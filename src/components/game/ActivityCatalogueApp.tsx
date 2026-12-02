import { useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { FootballTrainingGame } from "@/components/game/FootballTrainingGame";
import { FootballMatchGame } from "@/components/game/FootballMatchGame";
import {
  clearPendingMapActionKey,
  getPendingMapActionKey,
  requestMapPlaceAction,
} from "@/lib/map-api";
import { useGameTime } from "@/components/game/GameTimeProvider";
import { q, type Activity } from "@/lib/game";
import { ACTIVITY_CATEGORIES, parseJobActivityRequirements } from "@/lib/job-activity-model";
import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const CATEGORY_LABELS: Record<string, string> = {
  rest: "Rest",
  study: "Study",
  exercise: "Exercise",
  social: "Social",
  exploration: "Exploration",
  food: "Food",
  culture: "Culture",
  event: "Events",
  other: "Other",
};

type EligibilityContext = {
  level: number;
  reputation: number;
  locationId: string | null;
  locationSlug: string | null;
  hour: number;
  skills: Array<{ skill_slug: string; level: number; experience: number }>;
  itemSlugs: string[];
};

function requirementStatus(activity: Activity, context: EligibilityContext): string | null {
  const requirements = parseJobActivityRequirements(activity.requirements);

  if (requirements.level !== undefined && context.level < requirements.level) {
    return `Requires Level ${requirements.level}`;
  }

  if (
    requirements.minimumReputation !== undefined &&
    context.reputation < requirements.minimumReputation
  ) {
    return `Requires ${requirements.minimumReputation} reputation`;
  }

  if (activity.location_id && context.locationId !== activity.location_id) {
    return "Travel to the activity location first";
  }

  if (requirements.locationSlug && context.locationSlug !== requirements.locationSlug) {
    return `Requires ${requirements.locationSlug.replace(/-/g, " ")}`;
  }

  if (requirements.availableHours) {
    const { start, end } = requirements.availableHours;
    const isAvailable =
      start < end
        ? context.hour >= start && context.hour < end
        : context.hour >= start || context.hour < end;

    if (!isAvailable) {
      return `Available ${start}:00–${end}:00 game time`;
    }
  }

  for (const required of requirements.skills ?? []) {
    const skill = context.skills.find((item) => item.skill_slug === required.slug);
    const levelTooLow =
      required.minimumLevel !== undefined && (skill?.level ?? 0) < required.minimumLevel;
    const experienceTooLow =
      required.minimumExperience !== undefined &&
      (skill?.experience ?? 0) < required.minimumExperience;

    if (levelTooLow || experienceTooLow) {
      return `Requires ${required.slug.replace(/[-_]/g, " ")} skill`;
    }
  }

  const missingItem = (requirements.items ?? []).find((slug) => !context.itemSlugs.includes(slug));

  return missingItem ? `Requires ${missingItem.replace(/[-_]/g, " ")}` : null;
}

function unsupportedRewardMetadata(value: Activity["rewards"]): boolean {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }

  return Object.entries(value).some(([key, reward]) => {
    if (["energy", "hunger", "thirst"].includes(key)) {
      return false;
    }

    if (
      key === "social" &&
      typeof reward === "number" &&
      Number.isInteger(reward) &&
      reward >= -100 &&
      reward <= 100
    ) {
      return false;
    }

    if (
      key === "skillXp" &&
      reward !== null &&
      typeof reward === "object" &&
      !Array.isArray(reward)
    ) {
      const config = reward as Record<string, unknown>;
      return (
        typeof config["slug"] !== "string" ||
        !/^[a-z0-9]+([_-][a-z0-9]+)*$/.test(config["slug"]) ||
        typeof config["xp"] !== "number" ||
        !Number.isInteger(config["xp"]) ||
        config["xp"] < 0 ||
        config["xp"] > 10000
      );
    }

    return true;
  });
}

function configuredSocialReward(value: Activity["rewards"]): number | null {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  const reward = (value as Record<string, unknown>)["social"];
  return typeof reward === "number" && Number.isInteger(reward) && reward >= -100 && reward <= 100
    ? reward
    : null;
}

function configuredSkillReward(value: Activity["rewards"]) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  const config = (value as Record<string, unknown>)["skillXp"];
  if (config === null || typeof config !== "object" || Array.isArray(config)) {
    return null;
  }

  const reward = config as Record<string, unknown>;
  return typeof reward["slug"] === "string" &&
    /^[a-z0-9]+([_-][a-z0-9]+)*$/.test(reward["slug"]) &&
    typeof reward["xp"] === "number" &&
    Number.isInteger(reward["xp"]) &&
    reward["xp"] > 0 &&
    reward["xp"] <= 10000
    ? { slug: reward["slug"], xp: reward["xp"] }
    : null;
}

export function ActivityCatalogueApp() {
  const queryClient = useQueryClient();
  const { simulation, ready, busy, performCatalogActivity } = useGameTime();
  const { data: activities, isLoading, isError, refetch } = useQuery(q.activities());
  const { data: character } = useQuery(q.character());
  const { data: locations } = useQuery(q.locations());
  const { data: skills } = useQuery(q.playerSkills());
  const { data: inventory } = useQuery(q.inventory());
  const { data: history } = useQuery(q.activityCompletions());

  const [category, setCategory] = useState("all");
  const [locationFilter, setLocationFilter] = useState("all");
  const [submitting, setSubmitting] = useState<string | null>(null);
  const pendingRequestIds = useRef(new Map<string, string>());

  const location = locations?.find((row) => row.id === character?.current_location_id);
  const itemSlugs = useMemo(
    () =>
      (inventory ?? []).flatMap((row) => {
        const item = (row as { item?: { slug?: string } | null }).item;
        return item?.slug ? [item.slug] : [];
      }),
    [inventory],
  );

  const context = useMemo<EligibilityContext>(
    () => ({
      level: character?.level ?? 0,
      reputation: character?.reputation ?? 0,
      locationId: character?.current_location_id ?? null,
      locationSlug: location?.slug ?? null,
      hour: simulation.gameTime.hour,
      skills: (skills ?? []).map((skill) => ({
        skill_slug: skill.skill_slug,
        level: skill.level,
        experience: skill.experience,
      })),
      itemSlugs,
    }),
    [
      character?.level,
      character?.reputation,
      character?.current_location_id,
      location?.slug,
      simulation.gameTime.hour,
      skills,
      itemSlugs,
    ],
  );

  const sportsTraining = (activities ?? []).find(
    (activity) => activity.slug === "sports-ground-training",
  );
  const showSportsTraining =
    !!sportsTraining &&
    (category === "all" || category === "exercise") &&
    (locationFilter === "all" || locationFilter === sportsTraining.location_id);

  const catalogue = (activities ?? []).filter((activity) => {
    const metadata = activity.metadata;
    const isMapAction =
      metadata !== null &&
      typeof metadata === "object" &&
      !Array.isArray(metadata) &&
      metadata["server_action"] === "map_place_action";
    const matchesLocation =
      locationFilter === "all" ||
      (locationFilter === "any"
        ? activity.location_id === null
        : activity.location_id === locationFilter);

    return (
      activity.slug !== "sports-ground-training" &&
      !isMapAction &&
      matchesLocation &&
      (category === "all" || activity.category === category)
    );
  });

  const playerHistory = (history ?? []).filter((row) => row.character_id === character?.id);

  const cooldownFor = (activity: Activity) => {
    const latest = playerHistory.find((row) => row.activity_id === activity.id);
    if (!latest || latest.cooldown_minutes <= 0) {
      return null;
    }

    const endsAt = new Date(latest.completed_at).getTime() + latest.cooldown_minutes * 60_000;
    return endsAt > Date.now() ? endsAt : null;
  };

  const complete = async (activity: Activity) => {
    if (!ready || busy || submitting) {
      return;
    }

    setSubmitting(activity.slug);
    const storageKey = `osogbo-life:pending-catalog-activity:${character?.id ?? "unknown"}:${activity.slug}`;
    let storedRequestId: string | null = null;
    try {
      storedRequestId = localStorage.getItem(storageKey);
    } catch {
      // Storage may be unavailable in restricted browsing contexts; keep an in-memory fallback.
    }
    const requestId =
      pendingRequestIds.current.get(activity.slug) ?? storedRequestId ?? crypto.randomUUID();
    pendingRequestIds.current.set(activity.slug, requestId);
    try {
      localStorage.setItem(storageKey, requestId);
    } catch {
      // The in-memory request ID still protects retries while this app remains mounted.
    }

    try {
      const result = await performCatalogActivity(activity.slug, requestId);
      pendingRequestIds.current.delete(activity.slug);
      try {
        if (localStorage.getItem(storageKey) === requestId) {
          localStorage.removeItem(storageKey);
        }
      } catch {
        // No persistent key was available to clear.
      }

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: q.activities().queryKey }),
        queryClient.invalidateQueries({ queryKey: q.character().queryKey }),
        queryClient.invalidateQueries({ queryKey: q.playerSkills().queryKey }),
        queryClient.invalidateQueries({ queryKey: q.inventory().queryKey }),
        queryClient.invalidateQueries({ queryKey: q.notifications().queryKey }),
        queryClient.invalidateQueries({
          queryKey: q.missions(character?.user_id ?? "", character?.id ?? "").queryKey,
        }),
        queryClient.invalidateQueries({
          queryKey: q.activityCompletions().queryKey,
        }),
      ]);

      toast.success(
        result.duplicate
          ? `${result.activity.name} was already completed.`
          : `${result.activity.name} completed · +${result.activity.xp_reward} XP`,
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not complete this activity.");
    } finally {
      setSubmitting(null);
    }
  };

  const completeSportsTraining = async () => {
    const accountId = character?.user_id;
    const characterId = character?.id;
    if (!ready || busy || submitting || !accountId || !characterId) return;

    const landmarkId = "sports-ground";
    const actionId = "sport-open-training";
    const requestId = getPendingMapActionKey(accountId, characterId, landmarkId, actionId);
    setSubmitting("sports-ground-training");
    try {
      const result = await requestMapPlaceAction(landmarkId, actionId, requestId, accountId);
      clearPendingMapActionKey(accountId, characterId, landmarkId, actionId, requestId);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: q.character().queryKey }),
        queryClient.invalidateQueries({ queryKey: ["wallet"] }),
        queryClient.invalidateQueries({ queryKey: ["worldClock"] }),
        queryClient.invalidateQueries({ queryKey: ["mapLandmarkDetails", landmarkId] }),
      ]);
      window.dispatchEvent(new Event("osogbo:server-state-changed"));
      toast.success(result.message);
    } catch (error) {
      const code = error instanceof Error ? error.message : "";
      const messages: Record<string, string> = {
        NOT_AT_PLACE: "Travel to the Community Sports Ground before training.",
        PLACE_CLOSED: "Open training is unavailable at this game time.",
        COOLDOWN: "You need to wait before joining another training session.",
        INSUFFICIENT_FUNDS: "You do not have enough money for this activity.",
      };
      toast.error(messages[code] ?? "The training session could not be recorded. Try again.");
    } finally {
      setSubmitting(null);
    }
  };

  const filterableLocations = (locations ?? []).filter((row) =>
    (activities ?? []).some((activity) => activity.location_id === row.id),
  );

  return (
    <div className="phone-theme-page activity-catalogue" aria-label="Activities">
      <header className="activity-hero">
        <div>
          <h2 className="text-base font-bold">Activities</h2>
          <p className="text-xs text-muted-foreground">
            Find things to do around town. Your location, skills and game time affect availability.
          </p>
        </div>
        <span className="activity-clock">
          Day {simulation.gameTime.day} · {String(simulation.gameTime.hour).padStart(2, "0")}:
          {String(simulation.gameTime.minute).padStart(2, "0")}
        </span>
      </header>

      <div className="activity-location-field">
        <span id="activity-location-label">Location</span>
        <Select value={locationFilter} onValueChange={setLocationFilter}>
          <SelectTrigger
            className="activity-location-trigger"
            aria-labelledby="activity-location-label"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent
            position="popper"
            className="activity-location-content"
            style={{ zIndex: 150 }}
          >
            <SelectItem value="all">All locations</SelectItem>
            <SelectItem value="any">Anywhere</SelectItem>
            {filterableLocations.map((row) => (
              <SelectItem key={row.id} value={row.id}>
                {row.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="activity-chips" aria-label="Filter activities by category">
        <button
          type="button"
          onClick={() => setCategory("all")}
          aria-pressed={category === "all"}
          className="activity-chip"
        >
          All
        </button>
        {ACTIVITY_CATEGORIES.map((value) => (
          <button
            type="button"
            key={value}
            onClick={() => setCategory(value)}
            aria-pressed={category === value}
            className="activity-chip"
          >
            {CATEGORY_LABELS[value] ?? value}
          </button>
        ))}
      </div>

      {!ready && (
        <p role="status" className="rounded-xl border p-3 text-sm text-muted-foreground">
          Reconnecting your personal simulation. Activities unlock when the server confirms your
          session.
        </p>
      )}

      {isLoading ? (
        <p role="status" className="py-8 text-center text-sm text-muted-foreground">
          Loading activities…
        </p>
      ) : isError ? (
        <div role="alert" className="rounded-xl border p-4 text-sm">
          <p>Activities could not be loaded.</p>
          <Button className="mt-3" size="sm" variant="outline" onClick={() => void refetch()}>
            Try again
          </Button>
        </div>
      ) : catalogue.length === 0 && !showSportsTraining ? (
        <p className="rounded-xl border p-4 text-sm text-muted-foreground">
          No activities are available in this category.
        </p>
      ) : (
        <div className="activity-list">
          {showSportsTraining && sportsTraining && (
            <article key={sportsTraining.id} className="activity-card">
              <div className="activity-card-top">
                <div className="min-w-0">
                  <div className="activity-card-title">
                    <h3 className="font-semibold">Football penalty training</h3>
                    <span className="activity-tag">Sports</span>
                  </div>
                  <p className="activity-desc">
                    Take five shots at the Community Sports Ground. Score at least four to finish
                    the drill. The server records the training session and applies its configured
                    time and mood effects.
                  </p>
                </div>
                <span className="activity-duration">{sportsTraining.duration_minutes} min</span>
              </div>
              <div className="activity-meta">
                <span>📍 {locations?.find((row) => row.id === sportsTraining.location_id)?.name ?? "Community Sports Ground"}</span>
                <span>⚡ {sportsTraining.energy_delta} energy</span>
              </div>
              <FootballTrainingGame
                disabledReason={
                  character?.current_location_id !== sportsTraining.location_id
                    ? "Travel to the Community Sports Ground first."
                    : !ready
                      ? "Reconnect to the game server before training."
                      : busy
                        ? "Finish your current action before training."
                        : null
                }
                saving={submitting === "sports-ground-training"}
                onComplete={() => void completeSportsTraining()}
              />
              <FootballMatchGame
                locationId={sportsTraining.location_id ?? ""}
                accountId={character?.user_id ?? null}
                enabled={!!sportsTraining.location_id && character?.current_location_id === sportsTraining.location_id}
              />
            </article>
          )}
          {catalogue.map((activity) => {
            const blocked = requirementStatus(activity, context);
            const cooldown = cooldownFor(activity);
            const disabledReason = blocked ?? (cooldown ? "Cooling down" : null);
            const skillReward = configuredSkillReward(activity.rewards);
            const socialReward = configuredSocialReward(activity.rewards);
            const locationName = activity.location_id
              ? (locations?.find((row) => row.id === activity.location_id)?.name ??
                "Required location")
              : "Anywhere";

            return (
              <article key={activity.id} className="activity-card">
                <div className="activity-card-top">
                  <div className="min-w-0">
                    <div className="activity-card-title">
                      <h3 className="font-semibold">{activity.name}</h3>
                      <span className="activity-tag">
                        {CATEGORY_LABELS[activity.category] ?? activity.category}
                      </span>
                    </div>
                    <p className="activity-desc">{activity.description}</p>
                  </div>
                  <span className="activity-duration">{activity.duration_minutes} min</span>
                </div>

                <div className="activity-meta">
                  <span>📍 {locationName}</span>
                  <span>
                    ⚡ {activity.energy_delta > 0 ? "+" : ""}
                    {activity.energy_delta} energy
                  </span>
                  <span>
                    🍲 {activity.hunger_delta > 0 ? "+" : ""}
                    {activity.hunger_delta} hunger
                  </span>
                  <span>
                    💧 {activity.thirst_delta > 0 ? "+" : ""}
                    {activity.thirst_delta} thirst
                  </span>
                  <span>⭐ +{activity.xp_reward} XP</span>
                  {socialReward !== null && (
                    <span>
                      {socialReward > 0 ? "+" : ""}
                      {socialReward} social
                    </span>
                  )}
                  {skillReward && (
                    <span>
                      +{skillReward.xp} {skillReward.slug} skill XP
                    </span>
                  )}
                  {activity.cooldown_minutes > 0 && (
                    <span>Cooldown {activity.cooldown_minutes} min</span>
                  )}
                </div>

                {unsupportedRewardMetadata(activity.rewards) && (
                  <p className="activity-note">
                    Some configured reward metadata has no defined effect yet; it is not awarded.
                  </p>
                )}

                {disabledReason && <p className="activity-blocked">{disabledReason}</p>}

                {activity.slug === "sports-ground-training" ? (
                  <FootballTrainingGame
                    disabledReason={
                      disabledReason ??
                      (!ready
                        ? "Reconnect to the game server before training."
                        : busy
                          ? "Finish your current action before training."
                          : null)
                    }
                    saving={submitting === activity.slug}
                    onComplete={() => void complete(activity)}
                  />
                ) : (
                  <Button
                    className="activity-action"
                    size="sm"
                    disabled={!ready || busy || !!submitting || !!disabledReason}
                    onClick={() => void complete(activity)}
                  >
                    {submitting === activity.slug
                      ? "Completing…"
                      : (disabledReason ?? "Complete activity")}
                  </Button>
                )}
              </article>
            );
          })}
        </div>
      )}

      <section className="activity-history" aria-label="Recent activity history">
        <h3 className="text-sm font-semibold">Recent activity</h3>
        {playerHistory.length ? (
          <div className="activity-history-list">
            {playerHistory.slice(0, 8).map((entry) => (
              <div key={entry.id} className="activity-history-row">
                <span className="min-w-0">
                  <strong className="block truncate">{entry.activity_name}</strong>
                  <span className="text-muted-foreground">
                    {new Date(entry.completed_at).toLocaleString()}
                  </span>
                </span>
                <span className="shrink-0">+{entry.xp_reward} XP</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="activity-note">No completed catalogue activities yet.</p>
        )}
      </section>
    </div>
  );
}
