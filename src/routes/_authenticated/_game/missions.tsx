import { useState } from "react";
import { useMissionClaim } from "@/hooks/use-mission-claim";
import { useMissions } from "@/hooks/use-missions";
import { createFileRoute } from "@tanstack/react-router";
import { CheckCircle2, Gift, Target } from "lucide-react";
import { formatNaira } from "@/lib/game";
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

function MissionsPage() {
  const { user } = Route.useRouteContext();
  const { data: missions, isLoading, isError, refetch, userId, characterId } = useMissions();
  const claim = useMissionClaim(userId, characterId);
  const [claimingId, setClaimingId] = useState<string | null>(null);

  async function claimReward(id: string) {
    setClaimingId(id);
    try {
      await claim.mutate(id);
    } finally {
      setClaimingId(null);
    }
  }
  if (isLoading) return <LoadingState />;

  const sorted = orderedMissions(missions ?? []);
  const ready = sorted.filter((m) => m.status === "completed");
  const active = sorted.filter((m) => m.status !== "completed" && m.status !== "claimed");
  const done = sorted.filter((m) => m.status === "claimed");
  const total = sorted.length;
  const percent = total > 0 ? Math.round((done.length / total) * 100) : 0;

  function card(pm: PlayerMission) {
    const m = pm.mission!;
    const money = m.slug === "earn_10000";
    const ratio = m.target > 0 ? Math.max(0, Math.min(1, pm.progress / m.target)) : 0;
    const claimed = pm.status === "claimed";
    const completed = pm.status === "completed";
    const nearly = !claimed && !completed && ratio >= 0.8;
    const label = claimed ? "Done" : completed ? "Ready" : nearly ? "Almost there" : "In progress";
    return (
      <article
        key={pm.id}
        className={`missions-card is-${claimed ? "done" : completed ? "ready" : "active"}`}
      >
        <span className="missions-card-icon" aria-hidden="true">
          {claimed ? <CheckCircle2 size={18} /> : <Target size={18} />}
        </span>
        <div className="missions-card-body">
          <div className="missions-card-top">
            <h3>{m.title}</h3>
            <span className="missions-status">{label}</span>
          </div>
          <p>{m.description}</p>
          <div
            className="missions-bar"
            role="progressbar"
            aria-label={`${m.title} progress`}
            aria-valuemin={0}
            aria-valuemax={m.target}
            aria-valuenow={Math.min(pm.progress, m.target)}
          >
            <span style={{ width: `${ratio * 100}%` }} />
          </div>
          <div className="missions-card-meta">
            <span>
              {money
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
              disabled={claim.isPending}
              aria-busy={claimingId === pm.id}
              onClick={() => void claimReward(pm.id)}
            >
              {claimingId === pm.id ? "Claiming…" : "Claim reward"}
            </Button>
          )}
        </div>
      </article>
    );
  }

  return (
    <div className="missions-screen">
      <section className="missions-hero" aria-labelledby="missions-title">
        <p className="missions-eyebrow">Your next steps</p>
        <h1 id="missions-title">Missions</h1>
        <p className="missions-count">
          <strong>
            {done.length}/{total}
          </strong>{" "}
          completed
        </p>
        <div
          className="missions-bar is-hero"
          role="progressbar"
          aria-label="Missions completed"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={done.length}
        >
          <span style={{ width: `${percent}%` }} />
        </div>
        {ready.length > 0 && (
          <p className="missions-ready" role="status">
            <Gift size={16} aria-hidden="true" />
            {ready.length} reward{ready.length === 1 ? "" : "s"} ready to claim
          </p>
        )}
      </section>

      {ready.length > 0 && (
        <section className="missions-section">
          <h2>Ready to claim</h2>
          <div className="missions-list">{ready.map(card)}</div>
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
        {isError && (
          <div role="alert" className="missions-alert">
            Could not refresh lifetime missions.{" "}
            <Button onClick={() => void refetch()}>Try again</Button>
          </div>
        )}
        <div className="missions-list">{active.map(card)}</div>
      </section>

      {done.length > 0 && (
        <details className="missions-section missions-done">
          <summary>Completed ({done.length})</summary>
          <div className="missions-list">{done.map(card)}</div>
        </details>
      )}
    </div>
  );
}
