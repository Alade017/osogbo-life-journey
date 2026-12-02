import { useState } from "react";

type ShotLane = "left" | "centre" | "right";

const LANES: readonly ShotLane[] = ["left", "centre", "right"];
const SHOT_COUNT = 5;
const GOALS_TO_PASS = 4;

function createKeeperSequence(): ShotLane[] {
  return Array.from({ length: SHOT_COUNT }, () => LANES[Math.floor(Math.random() * LANES.length)] ?? "centre");
}

export function FootballTrainingGame({
  disabledReason,
  saving = false,
  onComplete,
  initialKeeperSequence,
}: {
  disabledReason: string | null;
  saving?: boolean;
  onComplete: () => void;
  /** Deterministic sequence seam for gameplay tests; normal play always generates a fresh sequence. */
  initialKeeperSequence?: readonly ShotLane[];
}) {
  const [keeperSequence, setKeeperSequence] = useState<readonly ShotLane[]>(
    () => initialKeeperSequence ?? createKeeperSequence(),
  );
  const [shots, setShots] = useState(0);
  const [goals, setGoals] = useState(0);
  const [finished, setFinished] = useState(false);
  const [lastShot, setLastShot] = useState<string | null>(null);

  const locked = Boolean(disabledReason) || saving || finished;

  function shoot(lane: ShotLane) {
    if (locked || shots >= SHOT_COUNT) return;
    const scored = keeperSequence[shots] !== lane;
    const nextGoals = goals + Number(scored);
    const nextShots = shots + 1;
    setGoals(nextGoals);
    setShots(nextShots);
    setLastShot(scored ? "Goal!" : "Saved by the goalkeeper.");
    if (nextShots === SHOT_COUNT) setFinished(true);
  }

  function reset() {
    setKeeperSequence(initialKeeperSequence ?? createKeeperSequence());
    setShots(0);
    setGoals(0);
    setFinished(false);
    setLastShot(null);
  }

  const passed = finished && goals >= GOALS_TO_PASS;

  return (
    <section className="football-training" aria-label="Football penalty training">
      <div className="football-training-heading">
        <div>
          <h4>Penalty challenge</h4>
          <p>Score at least {GOALS_TO_PASS} of {SHOT_COUNT} shots to finish the drill.</p>
        </div>
        <strong aria-label={`${goals} goals from ${shots} shots`}>{goals}/{SHOT_COUNT}</strong>
      </div>

      <div className="football-training-score" aria-label="Penalty progress">
        {Array.from({ length: SHOT_COUNT }, (_, index) => (
          <span
            key={index}
            className={index < goals ? "is-goal" : index < shots ? "is-saved" : ""}
            aria-label={index < goals ? "Goal" : index < shots ? "Saved" : "Not taken"}
          />
        ))}
      </div>

      {disabledReason ? (
        <p className="football-training-status" role="status">{disabledReason}</p>
      ) : finished ? (
        <p className="football-training-status" role="status">
          {passed
            ? `Drill passed — ${goals} goals from ${SHOT_COUNT}. Complete the session to record it.`
            : `Drill not passed — ${goals} goals. You need at least ${GOALS_TO_PASS}. Try again.`}
        </p>
      ) : (
        <>
          <p className="football-training-status" role="status">
            {lastShot ?? `Shot ${shots + 1} of ${SHOT_COUNT}. Pick a direction.`}
          </p>
          <div className="football-training-lanes" aria-label="Choose shot direction">
            {LANES.map((lane) => (
              <button
                key={lane}
                type="button"
                disabled={saving}
                onClick={() => shoot(lane)}
              >
                {lane === "left" ? "Left" : lane === "right" ? "Right" : "Centre"}
              </button>
            ))}
          </div>
        </>
      )}

      {passed && (
        <button
          type="button"
          className="football-training-complete"
          disabled={saving || Boolean(disabledReason)}
          onClick={onComplete}
        >
          {saving ? "Recording training…" : "Complete training"}
        </button>
      )}
      {finished && !passed && (
        <button type="button" className="football-training-retry" onClick={reset}>
          Try again
        </button>
      )}
    </section>
  );
}
