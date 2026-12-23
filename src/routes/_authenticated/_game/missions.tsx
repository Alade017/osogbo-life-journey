import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { Check, CheckCircle2, Gift, Target } from "lucide-react";
import { useMissionClaim } from "@/hooks/use-mission-claim";
import { useMissions } from "@/hooks/use-missions";
import { formatNaira } from "@/lib/game";
import {
  claimMissionChain,
  missionChainOptions,
  type MissionChain,
  type MissionStep,
} from "@/lib/mission-chain-service";
import { orderedMissions, type PlayerMission } from "@/lib/mission-service";
import { pageMeta } from "@/lib/seo";
import { Button } from "@/components/ui/button";
import { LoadingState } from "@/components/game/ui";
import { DailyTasks } from "@/components/game/DailyTasks";
import { LoginStreakSummary } from "@/components/game/LoginStreakSummary";
import "@/components/game/missions-screen.css";

export const Route = createFileRoute("/_authenticated/_game/missions")({
  head: () => pageMeta("Missions", "Complete missions in Osogbo to earn rewards and XP."),
  component: MissionsPage,
});

const stepValue = (step: MissionStep) =>
  step.metric === "income_earned"
    ? `${formatNaira(step.progress)} / ${formatNaira(step.target)}`
    : `${step.progress} / ${step.target}`;

function ChainCard({
  chain,
  onClaim,
  claiming,
}: {
  chain: MissionChain;
  onClaim?: (id: string) => void;
  claiming: boolean;
}) {
  const ready = !chain.claimed && chain.steps.length > 0 && chain.steps.every((s) => s.completed);
  const state = chain.claimed ? "done" : ready ? "ready" : "active";
  return (
    <article className={`missions-card is-${state}`}>
      <span className="missions-card-icon" aria-hidden="true">
        {chain.claimed ? <CheckCircle2 size={18} /> : <Target size={18} />}
      </span>
      <div className="missions-card-body">
        <div className="missions-card-top">
          <h3>{chain.title}</h3>
          <span className="missions-status">
            {chain.claimed ? "Claimed" : ready ? "Ready" : "In progress"}
          </span>
        </div>
        <p>{chain.description}</p>
        <ol className="missions-steps" aria-label={`${chain.title} steps`}>
          {chain.steps.map((step) => (
            <li key={step.id} className={step.completed ? "is-done" : undefined}>
              <span className="missions-step-dot" aria-hidden="true">
                {step.completed ? <Check size={14} /> : step.position}
              </span>
              <span className="missions-step-copy">
                <span>{step.title}</span>
                <span
                  className="missions-bar"
                  role="progressbar"
                  aria-label={step.title}
                  aria-valuemin={0}
                  aria-valuemax={step.target}
                  aria-valuenow={Math.min(step.progress, step.target)}
                >
                  <span
                    style={{ width: `${Math.min(100, (step.progress / step.target) * 100)}%` }}
                  />
                </span>
                <span className="missions-step-meta">{stepValue(step)}</span>
              </span>
            </li>
          ))}
        </ol>
        <div className="missions-card-meta">
          <span className="missions-reward">
            <Gift size={14} aria-hidden="true" />
            {formatNaira(chain.rewardMoney)}
            {chain.rewardXp ? ` · ${chain.rewardXp} XP` : ""}
          </span>
        </div>
        {ready && onClaim && (
          <Button
            variant="default"
            size="sm"
            className="missions-claim"
            disabled={claiming}
            aria-busy={claiming}
            onClick={() => onClaim(chain.id)}
          >
            {claiming ? "Claiming…" : "Claim reward"}
          </Button>
        )}
      </div>
    </article>
  );
}

function EarlierMissionCard({
  pm,
  onClaim,
  claiming,
}: {
  pm: PlayerMission;
  onClaim: (id: string) => void;
  claiming: boolean;
}) {
  const m = pm.mission!;
  const completed = pm.status === "completed";
  return (
    <article className={`missions-card is-${completed ? "ready" : "active"}`}>
      <span className="missions-card-icon" aria-hidden="true">
        <Target size={18} />
      </span>
      <div className="missions-card-body">
        <div className="missions-card-top">
          <h3>{m.title}</h3>
          <span className="missions-status">{completed ? "Ready" : "In progress"}</span>
        </div>
        <p>{m.description}</p>
        <div className="missions-card-meta">
          <span>
            {m.slug === "earn_10000"
              ? `${formatNaira(pm.progress)} / ${formatNaira(m.target)}`
              : `${pm.progress} / ${m.target}`}
          </span>
          <span className="missions-reward">
            <Gift size={14} aria-hidden="true" />
            {formatNaira(m.reward_money)}
            {m.reward_xp ? ` · ${m.reward_xp} XP` : ""}
          </span>
        </div>
        {completed && (
          <Button
            variant="default"
            size="sm"
            className="missions-claim"
            disabled={claiming}
            aria-busy={claiming}
            onClick={() => onClaim(pm.id)}
          >
            {claiming ? "Claiming…" : "Claim reward"}
          </Button>
        )}
      </div>
    </article>
  );
}

function MissionsPage() {
  const { user } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const chains = useQuery(missionChainOptions());
  const legacy = useMissions();
  const legacyClaim = useMissionClaim(legacy.userId, legacy.characterId);
  const [legacyClaimingId, setLegacyClaimingId] = useState<string | null>(null);

  const chainClaim = useMutation({
    mutationFn: claimMissionChain,
    retry: false,
    onSuccess: async (result) => {
      toast.success(
        `Reward claimed: ${formatNaira(result.money)}${result.xp ? ` · ${result.xp} XP` : ""}`,
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["missionChains"] }),
        queryClient.invalidateQueries({ queryKey: ["character"] }),
      ]);
    },
    onError: (error) => toast.error(error.message),
  });

  async function claimEarlier(id: string) {
    setLegacyClaimingId(id);
    try {
      await legacyClaim.mutate(id);
    } finally {
      setLegacyClaimingId(null);
    }
  }

  if (chains.isPending || legacy.isLoading) return <LoadingState />;

  const list = chains.data ?? [];
  const ready = list.filter(
    (c) => !c.claimed && c.steps.every((s) => s.completed) && c.steps.length > 0,
  );
  const active = list.filter((c) => !c.claimed && !ready.includes(c));
  const done = list.filter((c) => c.claimed);
  const earlier = orderedMissions(legacy.data ?? []).filter((pm) => pm.status !== "claimed");
  const percent = list.length > 0 ? Math.round((done.length / list.length) * 100) : 0;
  const readyCount = ready.length + earlier.filter((pm) => pm.status === "completed").length;

  return (
    <div className="missions-screen">
      <section className="missions-hero" aria-labelledby="missions-title">
        <p className="missions-eyebrow">Your next steps</p>
        <h1 id="missions-title">Missions</h1>
        <p className="missions-count">
          <strong>
            {done.length}/{list.length}
          </strong>{" "}
          chains completed
        </p>
        <div
          className="missions-bar is-hero"
          role="progressbar"
          aria-label="Missions completed"
          aria-valuemin={0}
          aria-valuemax={list.length}
          aria-valuenow={done.length}
        >
          <span style={{ width: `${percent}%` }} />
        </div>
        {readyCount > 0 && (
          <p className="missions-ready" role="status">
            <Gift size={16} aria-hidden="true" />
            {readyCount} reward{readyCount === 1 ? "" : "s"} ready to claim
          </p>
        )}
      </section>

      {chains.isError && (
        <div role="alert" className="missions-alert">
          Could not refresh missions.{" "}
          <Button onClick={() => void chains.refetch()}>Try again</Button>
        </div>
      )}

      {ready.length > 0 && (
        <section className="missions-section">
          <h2>Ready to claim</h2>
          <div className="missions-list">
            {ready.map((c) => (
              <ChainCard
                key={c.id}
                chain={c}
                claiming={chainClaim.isPending}
                onClaim={(id) => chainClaim.mutate(id)}
              />
            ))}
          </div>
        </section>
      )}

      <section className="missions-section missions-daily">
        <DailyTasks userId={user.id} />
      </section>

      <section className="missions-section">
        <LoginStreakSummary />
      </section>

      <section className="missions-section">
        <h2>Lifetime missions</h2>
        {active.length === 0 && <p className="missions-alert">No missions in progress.</p>}
        <div className="missions-list">
          {active.map((c) => (
            <ChainCard key={c.id} chain={c} claiming={false} />
          ))}
        </div>
      </section>

      {earlier.length > 0 && (
        <section className="missions-section">
          <h2>Earlier missions</h2>
          <p className="missions-alert">Rewards you already earned stay claimable here.</p>
          <div className="missions-list">
            {earlier.map((pm) => (
              <EarlierMissionCard
                key={pm.id}
                pm={pm}
                claiming={legacyClaimingId === pm.id}
                onClaim={(id) => void claimEarlier(id)}
              />
            ))}
          </div>
        </section>
      )}

      {done.length > 0 && (
        <details className="missions-section missions-done">
          <summary>Completed ({done.length})</summary>
          <div className="missions-list">
            {done.map((c) => (
              <ChainCard key={c.id} chain={c} claiming={false} />
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
