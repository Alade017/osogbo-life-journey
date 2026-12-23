import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useRouteContext } from "@tanstack/react-router";
import { Building2, Check, Flame, Gift, Target, X } from "lucide-react";
import { toast } from "sonner";
import { LiveOsogboWeather } from "@/components/game/LiveOsogboWeather";
import { useLoginStreak } from "@/hooks/login-streak-context";
import { useMissions } from "@/hooks/use-missions";
import {
  claimDailyTask,
  dailyTaskOptions,
  dailyTasksKey,
  type DailyTask,
} from "@/lib/daily-task-service";
import { activeGoal } from "@/lib/mission-service";

function TaskRow({
  task,
  busy,
  onCollect,
}: {
  task: DailyTask;
  busy: boolean;
  onCollect: (key: string) => void;
}) {
  const claimable = task.completed && !task.claimed;
  return (
    <li className="home-today-row">
      <span className="home-today-row-icon">
        <Gift size={16} aria-hidden="true" />
      </span>
      <span className="home-today-row-copy">
        <strong>{task.title}</strong>
        <small>+{task.rewardXp} XP</small>
      </span>
      {claimable ? (
        <button
          type="button"
          className="home-today-action"
          disabled={busy}
          onClick={() => onCollect(task.key)}
        >
          Collect
        </button>
      ) : (
        <span className={task.claimed ? "home-today-chip is-done" : "home-today-chip"}>
          {task.claimed ? (
            <>
              <Check size={13} aria-hidden="true" /> Claimed
            </>
          ) : (
            "To do"
          )}
        </span>
      )}
    </li>
  );
}

export function HomeTodayPanel({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useRouteContext({ from: "/_authenticated" });
  const streak = useLoginStreak();
  const missions = useMissions();
  const tasks = useQuery(dailyTaskOptions(user.id));
  const goal = activeGoal(missions.data ?? []);
  const goalTarget = Math.max(1, goal?.mission?.target ?? 1);
  const goalProgress = Math.max(0, Math.min(goalTarget, goal?.progress ?? 0));
  const days = streak?.snapshot?.streak ?? 0;

  const claim = useMutation({
    mutationFn: claimDailyTask,
    retry: false,
    onSuccess: async (result) => {
      toast.success(`Reward claimed: +${result.rewardXp} XP`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: dailyTasksKey(user.id) }),
        queryClient.invalidateQueries({ queryKey: ["character"] }),
        queryClient.invalidateQueries({ queryKey: ["missions"] }),
      ]);
    },
    onError: async (error) => {
      toast.error(error.message);
      await queryClient.invalidateQueries({ queryKey: dailyTasksKey(user.id) });
    },
  });

  function collect(key: string) {
    if (!tasks.data || !navigator.onLine) return;
    claim.mutate({ key, date: tasks.data.date });
  }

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
        <li className="home-today-row">
          <span className="home-today-row-icon">
            <Target size={16} aria-hidden="true" />
          </span>
          <span className="home-today-row-copy">
            <strong>{goal?.mission?.title ?? "No active goal"}</strong>
            <small>{goal?.mission?.description ?? "Start a mission to set a goal"}</small>
          </span>
          <span className="home-today-chip">
            {goalProgress}/{goalTarget}
          </span>
          <button
            type="button"
            className="home-today-action is-ghost"
            onClick={() => {
              onClose();
              void navigate({ to: "/missions" });
            }}
          >
            Open
          </button>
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
          <TaskRow key={task.key} task={task} busy={claim.isPending} onCollect={collect} />
        ))}
      </ul>
    </section>
  );
}
