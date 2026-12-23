import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMissionChains } from "@/hooks/use-mission-chains";
import { formatNaira } from "@/lib/game";

export function ActiveGoalSummary() {
  const query = useMissionChains();
  const [online, setOnline] = useState(() => typeof navigator === "undefined" || navigator.onLine);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  const chain = query.current?.chain ?? null;
  const step = query.current?.step ?? null;
  const target = Math.max(1, step?.target ?? 1);
  const progress = step ? Math.min(step.progress, target) : chain ? target : 0;
  const ready = chain !== null && step === null;
  return (
    <section className="home-active-goal game-panel" aria-label="Active goal">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong>{chain?.title ?? "Your next goal"}</strong>
        <Link
          to="/missions"
          className="inline-flex min-h-11 items-center font-semibold text-primary"
        >
          View missions
        </Link>
      </div>
      {!online && (
        <p className="text-sm text-muted-foreground">
          Offline — {query.data ? "showing last confirmed progress." : "connect to load goals."}
        </p>
      )}
      {query.isError && (
        <p role="alert">
          Could not refresh goals.{" "}
          <button
            type="button"
            className="min-h-11 font-semibold text-primary"
            disabled={!online || query.isFetching}
            onClick={() => void query.refetch()}
          >
            Try again
          </button>
        </p>
      )}
      {!query.data && !query.isError && online && <p role="status">Loading your goal…</p>}
      {chain && (
        <>
          <p className="text-sm text-muted-foreground">
            {ready ? "Ready to claim in Missions" : step?.title}
          </p>
          <div
            className="mt-2 h-2 overflow-hidden rounded-full bg-muted"
            role="meter"
            aria-label={`${chain.title} progress`}
            aria-valuemin={0}
            aria-valuemax={target}
            aria-valuenow={progress}
          >
            <div className="h-full bg-primary" style={{ width: `${(progress / target) * 100}%` }} />
          </div>
          <p className="mt-2 text-sm">
            {step?.metric === "income_earned"
              ? `${formatNaira(progress)} / ${formatNaira(target)}`
              : `${progress} / ${target}`}{" "}
            · Reward: {formatNaira(chain.rewardMoney)}
            {chain.rewardXp ? ` · ${chain.rewardXp} XP` : ""}
          </p>
        </>
      )}
      {query.data && !chain && (
        <p className="text-sm">
          {query.chains.length
            ? "All missions claimed. Explore daily tasks in Missions."
            : "No missions available yet."}
        </p>
      )}
    </section>
  );
}
