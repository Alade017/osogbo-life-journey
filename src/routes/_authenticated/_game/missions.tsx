import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Gift } from "lucide-react";
import { useRouteContext } from "@tanstack/react-router";
import { missionBoardCounts, missionChainOptions } from "@/lib/mission-chain-service";
import { pageMeta } from "@/lib/seo";
import { DailyTasks } from "@/components/game/DailyTasks";
import { LoginStreakSummary } from "@/components/game/LoginStreakSummary";
import { MissionBoard } from "@/components/game/MissionBoard";
import "@/components/game/missions-screen.css";

export const Route = createFileRoute("/_authenticated/_game/missions")({
  head: () => pageMeta("Missions", "Complete missions in Osogbo to earn rewards and XP."),
  component: MissionsPage,
});

function MissionsPage() {
  const { user } = Route.useRouteContext();
  const chains = useQuery(missionChainOptions());
  const { done, total, ready } = missionBoardCounts(chains.data ?? []);
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;

  return (
    <div className="missions-screen">
      <section className="missions-hero" aria-labelledby="missions-title">
        <p className="missions-eyebrow">Your next steps</p>
        <h1 id="missions-title">Missions</h1>
        <p className="missions-count">
          <strong>
            {done}/{total}
          </strong>{" "}
          chains completed
        </p>
        <div
          className="missions-bar is-hero"
          role="progressbar"
          aria-label="Missions completed"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={done}
        >
          <span style={{ width: `${percent}%` }} />
        </div>
        {ready > 0 && (
          <p className="missions-ready" role="status">
            <Gift size={16} aria-hidden="true" />
            {ready} reward{ready === 1 ? "" : "s"} ready to claim
          </p>
        )}
      </section>

      <section className="missions-section missions-daily">
        <DailyTasks userId={user.id} />
      </section>

      <section className="missions-section">
        <LoginStreakSummary />
      </section>

      <MissionBoard />
    </div>
  );
}
