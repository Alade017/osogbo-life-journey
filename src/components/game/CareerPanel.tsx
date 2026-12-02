import { useEffect, useMemo, useState } from "react";
import { useCareerDeadline } from "@/hooks/use-career-deadline";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { BriefcaseBusiness, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { q, rpc, formatNaira, useGameAction } from "@/lib/game";
import {
  canUseWorkplaceEntrance,
  requiresWorkplaceApproach,
  workplaceApproachHref,
  type WorkplaceArrival,
} from "@/game/career-workplace-arrival";
import { workplaceMapHref } from "@/components/map/map-location-links";
import { jobWorkplaceStatus, workplaceStatusMessage } from "@/lib/job-board-service";
import {
  canPromoteCareer,
  careerPathForJob,
  careerShiftReadiness,
  careerStepWait,
  isCareerJob,
  nextCareerStep,
} from "@/lib/career-rules";
import {
  cancelCareerShift,
  claimCareerShift,
  completeCareerStep,
  leaveCareer,
  loadCareerCatalog,
  loadCareerShifts,
  promoteCareer,
  startCareerShift,
} from "@/lib/career-service";

export function CareerPanel({
  mode = "all",
  workplaceArrival,
  onWorkActivity,
}: {
  mode?: "all" | "current" | "opportunities";
  workplaceArrival?: WorkplaceArrival | undefined;
  onWorkActivity?: ((working: boolean) => void) | undefined;
}) {
  const [selectedCareerJobId, setSelectedCareerJobId] = useState<string | null>(null);
  const [applicationComplete, setApplicationComplete] = useState(false);
  const { data: character } = useQuery(q.character());
  const { data: jobs } = useQuery(q.jobs());
  const { data: myJobs } = useQuery(q.myJobs());
  const locationQuery = useQuery(q.locations());
  const { data: locations } = locationQuery;
  const { data: skills } = useQuery(q.playerSkills());
  const catalog = useQuery({
    queryKey: ["careerCatalog"],
    queryFn: loadCareerCatalog,
    retry: false,
  });
  const history = useQuery({
    queryKey: ["careerShifts", character?.id],
    queryFn: loadCareerShifts,
    enabled: !!character,
    retry: false,
  });
  const timedEmployment = myJobs?.find((entry) => entry.is_current);
  const timedJob = jobs?.find((entry) => entry.id === timedEmployment?.job_id);
  const timedShift = history.data?.find((shift) => shift.status === "active");
  const deadline = timedShift
    ? Date.parse(timedShift.next_step_at)
    : timedJob && timedEmployment?.last_performed_at
      ? Date.parse(timedEmployment.last_performed_at) + timedJob.cooldown_minutes * 60_000
      : 0;
  const now = useCareerDeadline(mode === "opportunities" ? 0 : deadline);
  const apply = useGameAction(rpc.selectJob, {
    onSuccess: () => {
      setApplicationComplete(true);
      toast.success("Career application accepted");
    },
  });
  const start = useGameAction(startCareerShift, {
    onSuccess: () => toast.success("Shift started"),
  });
  const step = useGameAction(completeCareerStep, {
    onSuccess: () => toast.success("Work step complete"),
  });
  const claim = useGameAction(claimCareerShift, {
    onSuccess: (response) =>
      toast.success(
        response.duplicate
          ? "Shift already paid"
          : `Shift complete · ${formatNaira(response.earned)} paid`,
      ),
  });
  const cancel = useGameAction(cancelCareerShift, {
    onSuccess: () => toast.success("Shift cancelled; no pay was awarded"),
  });
  const promote = useGameAction(promoteCareer, {
    onSuccess: (response) => toast.success(`Promoted to ${response.title}`),
  });
  const leave = useGameAction(leaveCareer, {
    onSuccess: () => toast.success("You left your career"),
  });

  useEffect(() => {
    if (!onWorkActivity) return;
    onWorkActivity(step.isPending);
    return () => onWorkActivity(false);
  }, [onWorkActivity, step.isPending]);

  const careerJobs = useMemo(
    () => (jobs ?? []).filter((job) => isCareerJob(job.slug) && job.is_available),
    [jobs],
  );
  const selectedCareerJob = careerJobs.find((job) => job.id === selectedCareerJobId);
  const selectedCareerPath = selectedCareerJob ? careerPathForJob(selectedCareerJob.slug) : null;
  const selectedCareerRank = selectedCareerPath
    ? catalog.data?.ranks.find((rank) => rank.path_slug === selectedCareerPath && rank.level === 1)
    : undefined;
  const selectedCareerLocation = locations?.find(
    (location) => location.id === selectedCareerJob?.location_id,
  );
  const resolvedWorkplace = locations?.find(
    (location) => location.id === (timedShift?.location_id ?? timedJob?.location_id),
  );
  const requiresApproach = useMemo(
    () => requiresWorkplaceApproach(resolvedWorkplace),
    [resolvedWorkplace],
  );

  if (catalog.isLoading || history.isLoading)
    return <section className="game-panel mb-5 p-4">Loading career paths…</section>;
  if (catalog.isError || history.isError)
    return (
      <section className="game-panel mb-5 p-4" role="alert">
        <h2 className="font-display text-lg font-bold">Careers are unavailable</h2>
        <p className="text-sm text-muted-foreground">
          Your existing jobs are still available. Retry when the career service is ready.
        </p>
        <Button
          variant="plain"
          className="mt-2"
          onClick={() => {
            void catalog.refetch();
            void history.refetch();
          }}
        >
          Retry careers
        </Button>
      </section>
    );
  if (!catalog.data || !history.data || !character || !jobs) return null;

  const currentEmployment = myJobs?.find((entry) => entry.is_current);
  const currentJob = jobs.find((entry) => entry.id === currentEmployment?.job_id);
  const activeCareer = currentJob && isCareerJob(currentJob.slug) ? currentJob : null;
  const currentWorkplaceStatus = jobWorkplaceStatus(
    activeCareer?.location_id,
    character.current_location_id,
    locations,
    locationQuery,
  );
  const activeShift = history.data.find((shift) => shift.status === "active");
  const shiftWorkplaceStatus = jobWorkplaceStatus(
    activeShift?.location_id,
    character.current_location_id,
    locations,
    locationQuery,
  );
  const destinationId = activeShift?.location_id ?? activeCareer?.location_id;
  const destinationStatus = activeShift ? shiftWorkplaceStatus : currentWorkplaceStatus;
  const workplace = locations?.find((location) => location.id === destinationId);
  const atWorkplaceEntrance = canUseWorkplaceEntrance(
    destinationId,
    requiresApproach,
    workplaceArrival,
  );
  const insideHome = !!character.inside_home_property_id;
  const readyAtWorkplace = atWorkplaceEntrance && !insideHome;
  const currentPath = activeCareer ? careerPathForJob(activeCareer.slug) : null;
  const shiftReadiness =
    activeCareer && currentEmployment
      ? careerShiftReadiness(activeCareer, character, currentEmployment.last_performed_at, now)
      : null;
  const stepWait = activeShift ? careerStepWait(activeShift.next_step_at, now) : null;
  const nextStep = activeShift ? nextCareerStep(activeShift.step_count) : null;
  const rank = catalog.data.ranks.find(
    (item) => item.path_slug === currentPath && item.level === currentEmployment?.career_level,
  );
  const shiftRank = activeShift
    ? catalog.data.ranks.find(
        (item) => item.path_slug === activeShift.path_slug && item.level === activeShift.rank_level,
      )
    : undefined;
  const nextRank = catalog.data.ranks.find(
    (item) =>
      item.path_slug === currentPath && item.level === (currentEmployment?.career_level ?? 0) + 1,
  );
  const skillLevel =
    skills?.find((item) => item.skill_slug === activeCareer?.skill_reward_slug)?.level ?? 0;
  const promotionReady =
    !!currentEmployment &&
    canPromoteCareer(
      currentEmployment.career_level,
      currentEmployment.times_performed,
      skillLevel,
      nextRank,
    );
  const pending =
    apply.isPending ||
    start.isPending ||
    step.isPending ||
    claim.isPending ||
    cancel.isPending ||
    promote.isPending ||
    leave.isPending;

  return (
    <section
      className="game-panel mb-5 space-y-4 p-4"
      aria-label={mode === "current" ? "Current career" : "Career paths"}
    >
      <div>
        <p className="jobs-eyebrow">BUILD YOUR FUTURE</p>
        <h2 id="career-title" className="font-display text-xl font-bold">
          {mode === "current" ? "Your career progression" : "Career paths"}
        </h2>
        <p className="text-sm text-muted-foreground">
          Apply at a workplace, complete three steps per shift, then claim your pay.
        </p>
      </div>

      {mode === "current" && !activeCareer && (
        <p className="text-sm text-muted-foreground">
          Choose a career path in Opportunities to start working toward promotions.
        </p>
      )}
      {mode !== "opportunities" && activeCareer && currentEmployment && rank && (
        <div className="rounded-xl border border-border bg-muted/40 p-4 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                Your career · Level {rank.level}/3
              </p>
              <h3 className="font-display text-lg font-bold">{rank.title}</h3>
              <p className="text-sm">
                {activeCareer.name} · {formatNaira(rank.salary)} per completed shift
              </p>
              <p className="text-xs text-muted-foreground">
                {currentEmployment.times_performed} completed shifts · {skillLevel}{" "}
                {activeCareer.skill_reward_slug.replaceAll("_", " ")} skill
              </p>
            </div>
            <Button
              variant="plain"
              disabled={pending || !!activeShift}
              onClick={() => leave.mutate(undefined)}
            >
              Leave career
            </Button>
          </div>
          {nextRank && (
            <div className="text-sm">
              <p>
                Next: <strong>{nextRank.title}</strong> · {formatNaira(nextRank.salary)}/shift
              </p>
              <p className="text-muted-foreground">
                Requires {nextRank.required_shifts} completed shifts and level{" "}
                {nextRank.required_skill_level}{" "}
                {activeCareer.skill_reward_slug.replaceAll("_", " ")}.
              </p>
              <div className="mt-2 grid gap-1 text-xs">
                <label>
                  Completed shifts: {currentEmployment.times_performed}/{nextRank.required_shifts}
                  <progress
                    className="block w-full"
                    max={Math.max(1, nextRank.required_shifts)}
                    value={Math.min(currentEmployment.times_performed, nextRank.required_shifts)}
                  />
                </label>
                <label>
                  Skill level: {skillLevel}/{nextRank.required_skill_level}
                  <progress
                    className="block w-full"
                    max={Math.max(1, nextRank.required_skill_level)}
                    value={Math.min(skillLevel, nextRank.required_skill_level)}
                  />
                </label>
              </div>
              <Button
                variant="plain"
                className="mt-2"
                disabled={!promotionReady || pending || !!activeShift}
                onClick={() => promote.mutate(undefined)}
              >
                {promote.isPending ? "Promoting…" : "Claim promotion"}
              </Button>
              {activeShift && (
                <p className="mt-2 text-muted-foreground">
                  Finish or cancel your active shift before promotion.
                </p>
              )}
            </div>
          )}
          {activeShift ? (
            <div className="space-y-3 rounded-xl border border-border bg-card p-3">
              <p className="font-bold">Shift in progress · {activeShift.step_count}/3 steps</p>
              <progress
                className="w-full"
                max={3}
                value={activeShift.step_count}
                aria-label="Completed work steps"
              />
              {shiftRank && nextStep !== null && (
                <p className="text-sm font-semibold">
                  Next activity: {shiftRank.steps[nextStep - 1]}
                </p>
              )}
              <ol className="space-y-2">
                {(shiftRank?.steps ?? rank.steps).map((label, index) => (
                  <li key={label} className="flex items-center gap-2 text-sm">
                    <span
                      aria-hidden="true"
                      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted font-bold"
                    >
                      {index < activeShift.step_count ? "✓" : index + 1}
                    </span>
                    <span>{label}</span>
                  </li>
                ))}
              </ol>
              {nextStep !== null ? (
                <Button
                  disabled={
                    pending ||
                    shiftWorkplaceStatus !== "here" ||
                    !readyAtWorkplace ||
                    stepWait !== 0
                  }
                  onClick={() =>
                    step.mutate({ shiftId: activeShift.id, step: activeShift.step_count + 1 })
                  }
                >
                  {step.isPending ? "Saving…" : `Complete step ${activeShift.step_count + 1}`}
                </Button>
              ) : (
                <Button
                  disabled={
                    pending ||
                    shiftWorkplaceStatus !== "here" ||
                    !readyAtWorkplace ||
                    stepWait !== 0 ||
                    activeShift.step_count !== 3
                  }
                  onClick={() => claim.mutate(activeShift.id)}
                >
                  {claim.isPending ? "Confirming pay…" : "Finish shift and claim pay"}
                </Button>
              )}
              {shiftWorkplaceStatus !== "here" && (
                <p className="text-sm text-clay">{workplaceStatusMessage(shiftWorkplaceStatus)}</p>
              )}
              {stepWait !== 0 && (
                <p className="text-xs text-muted-foreground">
                  {stepWait === null
                    ? "Checking activity timing…"
                    : `Next action ready in ${stepWait}s.`}
                </p>
              )}
              <Button
                variant="plain"
                disabled={pending}
                onClick={() => cancel.mutate(activeShift.id)}
              >
                Cancel shift
              </Button>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">
                Shift hours: {activeCareer.shift_start_hour}:00–{activeCareer.shift_end_hour}:00 ·{" "}
                {activeCareer.energy_cost} energy
              </p>
              {shiftReadiness && !shiftReadiness.ready && (
                <p role="status" className="text-sm text-muted-foreground">
                  {shiftReadiness.reason}
                  {shiftReadiness.readyAt !== null &&
                    ` (${Math.ceil((shiftReadiness.readyAt - now) / 1000)}s remaining)`}
                </p>
              )}
              <Button
                disabled={
                  pending ||
                  currentWorkplaceStatus !== "here" ||
                  !readyAtWorkplace ||
                  !shiftReadiness?.ready
                }
                onClick={() => start.mutate(undefined)}
              >
                {start.isPending ? "Starting…" : "Start career shift"}
              </Button>
            </div>
          )}
          {destinationStatus === "here" && !readyAtWorkplace && workplace && (
            <div className="space-y-2" role="status">
              <p className="text-sm text-muted-foreground">
                {insideHome
                  ? "Leave your home before reporting to work."
                  : "Reach the workplace entrance before clocking in or continuing your shift."}
              </p>
              <a
                className="block text-sm font-semibold underline"
                href={insideHome ? "/house" : workplaceApproachHref(workplace.slug)}
              >
                {insideHome ? "Return to your home exit" : "Walk to workplace entrance"}
              </a>
            </div>
          )}
          {destinationStatus === "here" && readyAtWorkplace && (
            <p className="text-sm text-muted-foreground" role="status">
              {requiresApproach ? "Workplace entrance reached." : "Workplace location confirmed."}
            </p>
          )}
          {destinationStatus !== "here" &&
            (() => {
              const workplace = locations?.find((item) => item.id === destinationId);
              return destinationStatus === "away" && workplace ? (
                <a
                  className="block text-sm font-semibold underline"
                  href={workplaceMapHref(workplace.slug)}
                >
                  Plan commute to your workplace
                </a>
              ) : (
                <p className="text-sm text-muted-foreground" role="status">
                  {workplaceStatusMessage(destinationStatus)}
                </p>
              );
            })()}
        </div>
      )}

      {mode !== "current" && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {careerJobs.map((job) => {
            const pathSlug = careerPathForJob(job.slug);
            const path = catalog.data.paths.find((item) => item.slug === pathSlug);
            const entry = catalog.data.ranks.find(
              (item) => item.path_slug === pathSlug && item.level === 1,
            );
            const location = locations?.find((item) => item.id === job.location_id);
            const status = jobWorkplaceStatus(
              job.location_id,
              character.current_location_id,
              locations,
              locationQuery,
            );
            const here = status === "here";
            const alreadyEmployed = !!activeCareer && activeCareer.id !== job.id;
            return (
              <article
                key={job.id}
                className="min-w-0 space-y-2 rounded-xl border border-border bg-card p-3"
              >
                <p className="flex items-center gap-1 text-xs font-bold text-muted-foreground">
                  <MapPin size={13} /> {location?.name ?? "Workplace"}
                </p>
                <h3 className="flex items-center gap-2 font-display font-bold">
                  <BriefcaseBusiness size={17} /> {path?.name ?? job.name}
                </h3>
                <p className="text-sm text-muted-foreground">
                  {path?.description ?? job.description}
                </p>
                <p className="text-sm">
                  <strong>{entry?.title}</strong> · {formatNaira(entry?.salary)}/shift · 3 ranks
                </p>
                {activeCareer?.id === job.id ? (
                  <p className="text-sm font-bold">Your current workplace</p>
                ) : status === "away" && location ? (
                  <Button asChild variant="plain" className="w-full">
                    <a href={workplaceMapHref(location.slug)}>Plan travel to apply</a>
                  </Button>
                ) : (
                  <Button
                    className="w-full"
                    disabled={
                      !here || pending || alreadyEmployed || character.level < job.required_level
                    }
                    onClick={() => {
                      setApplicationComplete(false);
                      setSelectedCareerJobId(job.id);
                    }}
                  >
                    {!here
                      ? workplaceStatusMessage(status)
                      : alreadyEmployed
                        ? "Leave current career first"
                        : character.level < job.required_level
                          ? `Requires level ${job.required_level}`
                          : apply.isPending
                            ? "Applying…"
                            : "Apply for career"}
                  </Button>
                )}
              </article>
            );
          })}
        </div>
      )}
      <Dialog
        open={!!selectedCareerJob}
        onOpenChange={(open) => {
          if (!open) setSelectedCareerJobId(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Review your career application</DialogTitle>
            <DialogDescription>
              Check the starting role and workplace before applying. Your eligibility and employment
              will still be validated by the game server.
            </DialogDescription>
          </DialogHeader>
          {selectedCareerJob && (
            <div className="career-application-review">
              {applicationComplete ? (
                <div className="career-application-success" role="status">
                  <span aria-hidden="true">✓</span>
                  <strong>Application successful</strong>
                  <p>You are now on the {selectedCareerPath ?? "selected"} career path.</p>
                  <p>{selectedCareerJob.name} · {formatNaira(selectedCareerRank?.salary ?? selectedCareerJob.salary)} per shift</p>
                </div>
              ) : (
                <>
                  <span className="career-application-step">STEP 2 OF 3 · REVIEW</span>
                  <h3>{selectedCareerJob.name}</h3>
                  <p>{selectedCareerLocation?.name ?? "Workplace"} · {selectedCareerPath ?? "Career path"}</p>
                  <dl>
                    <div><dt>Starting rank</dt><dd>{selectedCareerRank?.title ?? "Level 1"}</dd></div>
                    <div><dt>Starting pay</dt><dd>{formatNaira(selectedCareerRank?.salary ?? selectedCareerJob.salary)} per shift</dd></div>
                    <div><dt>Progression</dt><dd>3 career ranks</dd></div>
                    <div><dt>Work schedule</dt><dd>{selectedCareerJob.shift_start_hour}:00–{selectedCareerJob.shift_end_hour}:00</dd></div>
                  </dl>
                  <p className="career-application-note">
                    Applying changes your active career. Existing work and payment history remains recorded.
                  </p>
                </>
              )}
            </div>
          )}
          <DialogFooter>
            {applicationComplete ? (
              <Button onClick={() => setSelectedCareerJobId(null)}>Done</Button>
            ) : (
              <>
                <Button variant="plain" onClick={() => setSelectedCareerJobId(null)}>Cancel</Button>
                <Button
                  disabled={!selectedCareerJob || apply.isPending}
                  onClick={() => {
                    if (selectedCareerJob) apply.mutate(selectedCareerJob.id);
                  }}
                >
                  {apply.isPending ? "Submitting…" : "Confirm & apply"}
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {mode === "all" && (
        <section className="text-sm">
          <h3 className="font-semibold">Shift history</h3>
          {history.data.filter((shift) => shift.status === "completed").length === 0 ? (
            <p className="mt-2 text-muted-foreground">No completed career shifts yet.</p>
          ) : (
            <ul className="mt-2 space-y-1">
              {history.data
                .filter((shift) => shift.status === "completed")
                .map((shift) => (
                  <li
                    key={shift.id}
                    className="flex justify-between gap-2 border-b border-border py-1"
                  >
                    <span>
                      {shift.path_slug} · Level {shift.rank_level}
                    </span>
                    <strong>{formatNaira(shift.paid_amount)}</strong>
                  </li>
                ))}
            </ul>
          )}
        </section>
      )}
    </section>
  );
}
