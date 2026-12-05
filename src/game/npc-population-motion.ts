import type { PoseMotion } from "@/components/3d/humanoid-pose";

/** Render actual movement first; unsupported activities fall back to a safe idle pose. */
export function populationNpcMotion(moving: boolean, activity: string): PoseMotion {
  if (moving) return "Walk";
  switch (activity) {
    case "working":
    case "work":
      return "Work";
    case "socializing":
    case "talk":
      return "Talk";
    case "sitting":
    case "sit":
      return "Sit";
    case "cooking":
    case "cook":
      return "Cook";
    case "eating":
    case "eat":
      return "Eat";
    case "drinking":
    case "drink":
      return "Drink";
    case "dancing":
    case "dance":
      return "Dance";
    case "interact":
    case "greeting":
      return "Interact";
    default:
      return "Idle";
  }
}
