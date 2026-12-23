import { useQuery } from "@tanstack/react-query";
import { Link, useRouteContext } from "@tanstack/react-router";
import {
  BookOpen,
  Building2,
  Check,
  ChevronRight,
  Flame,
  Target,
  Users,
  Utensils,
  X,
  type LucideIcon,
} from "lucide-react";
import { LiveOsogboWeather } from "@/components/game/LiveOsogboWeather";
import { useLoginStreak } from "@/hooks/login-streak-context";
import { dailyTaskOptions, type DailyTask } from "@/lib/daily-task-service";
import { currentMissionStep, missionChainOptions } from "@/lib/mission-chain-service";

const TASK_ICON: Record<DailyTask["action"], LucideIcon> = {
  eat: Utensils,
  study: BookOpen,
  socialize: Users,
};

function TaskRow({ task }: { task: DailyTask }) {
  const Icon = TASK_ICON[task.action];
  return (
    <li className="home-today-row">
      <span className="home-today-row-icon">
        <Icon size={16} aria-hidden="true" />
      </span>
      <span className="home-today-row-copy">
        <strong>{task.title}</strong>
        <small>+{task.rewardXp} XP</small>
      </span>
      <span className={task.claimed ? "home-today-chip is-done" : "home-today-chip"}>
        {task.claimed ? (
          <>
            <Check size={13} aria-hidden="true" /> Claimed
          </>
        ) : task.completed ? (
          "Ready"
        ) : (
          "To do"
        )}
      </span>
    </li>
  );
}

export function HomeTodayPanel({ onClose }: { onClose: () => void }) {
  const { user } = useRouteContext({ from: "/_authenticated" });
  const streak = useLoginStreak();
  const tasks = useQuery(dailyTaskOptions(user.id));
  const chains = useQuery(missionChainOptions());
  const current = currentMissionStep(chains.data ?? []);
  const goalStep = current?.step ?? null;
  const goalTitle = current ? `${current.chain.title}` : "No active missions";
  const goalDetail = goalStep
    ? goalStep.title
    : current
      ? "Ready to claim on Missions"
      : "Check back for new missions";
  const goalTarget = Math.max(1, goalStep?.target ?? 1);
  const goalProgress = goalStep ? Math.min(goalStep.progress, goalTarget) : current ? 1 : 0;
  const goalPercent = Math.round((goalProgress / goalTarget) * 100);
  const days = streak?.snapshot?.streak ?? 0;

  return (
    <section className="home-today-panel" aria-label="Today in Osogbo">
      <div className="home-today-head">
        <span className="home-today-title">
          <span className="home-today-icon">
            <Building2 size={16} aria-hidden="true" />
          </span>
          <span>
            <small>City</small>
            <strong>Osogbo today</strong>
          </span>
        </span>
        <button type="button" aria-label="Close today panel" onClick={onClose}>
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      <div className="home-today-weather">
        <LiveOsogboWeather compact />
      </div>
      <ul className="home-today-list">
        <li className="home-today-row-link">
          <Link
            to="/missions"
            className="home-today-row is-goal"
            aria-label={`Open missions: ${goalTitle}`}
            onClick={onClose}
          >
            <span className="home-today-row-icon">
              <Target size={16} aria-hidden="true" />
            </span>
            <span className="home-today-row-copy">
              <strong>{goalTitle}</strong>
              <small>{goalDetail}</small>
              {current && (
                <span className="home-today-bar" aria-hidden="true">
                  <span style={{ width: `${goalPercent}%` }} />
                </span>
              )}
            </span>
            <span className="home-today-row-end">
              {current && (
                <span className="home-today-chip">
                  {goalProgress}/{goalTarget}
                </span>
              )}
              <ChevronRight size={16} aria-hidden="true" />
            </span>
          </Link>
        </li>
        <li className="home-today-row">
          <span className="home-today-row-icon">
            <Flame size={16} aria-hidden="true" />
          </span>
          <span className="home-today-row-copy">
            <strong>{days} day login streak</strong>
            <small>Log in daily to keep it going</small>
          </span>
        </li>
        {tasks.data?.tasks.map((task) => (
          <TaskRow key={task.key} task={task} />
        ))}
      </ul>
    </section>
  );
}
