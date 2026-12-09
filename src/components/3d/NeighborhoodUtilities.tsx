import { useMemo } from "react";
import { WorldInstances, type WorldInstance } from "./WorldScene";

const POLE_HEIGHT = 5.8;
const CROSSARM = 1.15;

export function NeighborhoodUtilities({ runs }: { runs: readonly (readonly [number, number][])[] }) {
  const { poles, arms, wires } = useMemo(() => {
    const poles: WorldInstance[] = [], arms: WorldInstance[] = [], wires: WorldInstance[] = [];
    for (const run of runs) {
      run.forEach(([x, z], index) => {
        poles.push({ position: [x, POLE_HEIGHT / 2, z], scale: [0.16, POLE_HEIGHT, 0.16] });
        const previous = run[index - 1], next = run[index + 1];
        const adjacent = next ?? previous;
        if (!adjacent) return;
        const angle = Math.atan2(adjacent[1] - z, adjacent[0] - x);
        arms.push({ position: [x, POLE_HEIGHT - 0.2, z], scale: [CROSSARM, 0.09, 0.09], rotation: Math.PI / 2 - angle });
        if (!next) return;
        const dx = next[0] - x, dz = next[1] - z;
        const length = Math.hypot(dx, dz);
        if (length <= 0) return;
        for (const side of [-1, 1]) {
          const offset = side * CROSSARM * 0.38;
          wires.push({
            position: [(x + next[0]) / 2 - dz / length * offset, POLE_HEIGHT - 0.12, (z + next[1]) / 2 + dx / length * offset],
            scale: [length, 0.025, 0.025],
            rotation: -Math.atan2(dz, dx),
          });
        }
      });
    }
    return { poles, arms, wires };
  }, [runs]);
  return <>
    <WorldInstances items={poles} tone="concrete" />
    <WorldInstances items={arms} tone="metal" />
    <WorldInstances items={wires} tone="metal" castShadow={false} />
  </>;
}
