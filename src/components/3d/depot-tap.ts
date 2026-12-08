import type { ThreeEvent } from "@react-three/fiber";

export function depotTap(action: (event: ThreeEvent<MouseEvent>) => void) {
  return (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    if (event.delta <= 5) action(event);
  };
}
