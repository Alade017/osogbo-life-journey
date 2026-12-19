import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { workstationForJob } from "@/game/elegance-workstations";
import { formatNaira, q, rpc, useGameAction } from "@/lib/game";

/**
 * Compact task pills for work mode. The shift pill is enabled only when the player has reached the
 * station that the current job is performed at. The server still enforces the shift rules.
 */
export function WorkPillBar({ stationId }: { stationId: string | null }) {
  const { data: myJobs } = useQuery(q.myJobs());
  const { data: jobs } = useQuery(q.jobs());
  const job = myJobs?.find((entry) => entry.is_current);
  const slug = job ? jobs?.find((entry) => entry.id === job.job_id)?.slug : undefined;
  const station = slug ? workstationForJob(slug) : null;
  const atStation = !!station && stationId === station;
  const shift = useGameAction(rpc.performJob, {
    onSuccess: (r) => {
      toast.success(
        `Shift done! +${formatNaira(r.earned)} · +${r.xp} XP · ${r.duration_minutes} min`,
      );
    },
  });

  if (!job) return null;

  return (
    <div className="work-pill-bar" role="toolbar" aria-label="Work tasks">
      <button
        type="button"
        className="work-pill"
        disabled={!atStation || shift.isPending}
        onClick={() => shift.mutate({ requestId: crypto.randomUUID() })}
      >
        {shift.isPending ? "Working…" : "Start shift"}
      </button>
      {!atStation && <span className="work-pill-hint">Walk to your station</span>}
    </div>
  );
}
