export const osunMallLocation = {
  slug: "osun-mall",
  tagline: "Shopping, dining and leisure",
  description:
    "A multi-level mall with a forecourt, atrium, electronics displays, food court, fashion and arcade.",
};

export const retiredMallShop = "osun-mall-wholesale";
export const retiredMallPlace = "osun-mall-supermarket";

export function isRetiredMallAction(landmarkId: string, actionId: string) {
  return (
    landmarkId === osunMallLocation.slug &&
    (actionId === "mall-bulk-shopping" || actionId === "mall-career-board")
  );
}
