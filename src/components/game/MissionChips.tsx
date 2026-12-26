import { ArrowUpRight, Gift, ListChecks } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { formatNaira } from "@/lib/game";
import { useMissionChains } from "@/hooks/use-mission-chains";

export function MissionChips() {
  const { chains, isError, isPending, isChainReady } = useMissionChains();
  const active = chains
    .filter((chain) => !chain.claimed)
    .sort((a, b) => Number(isChainReady(b)) - Number(isChainReady(a)));

  if (!chains.length && isError)
    return <Link to="/missions">Open Missions to retry loading goals</Link>;
  if (!chains.length && isPending) return <p role="status">Loading goals…</p>;
  if (!active.length) return null;
  const [first] = active;
  if (!first) return null;

  const done = first.steps.filter((s) => s.completed).length;
  const percent = Math.round((done / Math.max(1, first.steps.length)) * 100);
  const ready = isChainReady(first);

  return (
    <section className="city-mission-chips" aria-label="Active missions">
      <article className="city-mission-chip" key={first.id}>
        <div className="city-mission-heading">
          <span className="city-mission-icon">
            <ListChecks size={16} aria-hidden="true" />
          </span>
          <span className="city-mission-title">{first.title}</span>
          <span className="city-mission-progress">{percent}%</span>
        </div>
        <div className="city-mission-detail">
          <p>{first.description}</p>
          {ready && <p>Ready to claim in Missions</p>}
          <span className="city-mission-reward">
            <Gift size={14} aria-hidden="true" />
            {formatNaira(first.rewardMoney)}
            {first.rewardXp ? ` · ${first.rewardXp} XP` : ""}
          </span>
          <span
            className="city-mission-track"
            role="meter"
            aria-label={`${first.title} progress`}
            aria-valuemin={0}
            aria-valuemax={first.steps.length}
            aria-valuenow={done}
          >
            <i style={{ width: `${percent}%` }} />
          </span>
          <Link to="/missions" className="city-mission-link">
            View missions <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </article>
      {active.length > 1 && (
        <Link to="/missions" className="city-mission-more">
          View {active.length - 1} other active mission{active.length - 1 === 1 ? "" : "s"}
        </Link>
      )}
    </section>
  );
}
