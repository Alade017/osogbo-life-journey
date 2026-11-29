import { WorldInstances, type WorldInstance } from "./WorldScene";

const stockColors = ["#b46446", "#668856", "#e5bf6c", "#6b96a7", "#d9d4bc"];

export function MallGroceryShelves({
  width,
  length,
  assortment,
}: {
  width: number;
  length: number;
  assortment: number;
}) {
  const slots = Math.floor(length / 0.43);
  const shelfTiers = [0.32, 0.71, 1.1, 1.49];

  return (
    <>
      <WorldInstances
        items={[
          { position: [0, 0.15, 0], scale: [width, 0.3, length] },
          { position: [0, 0.92, 0], scale: [0.08, 1.72, length] },
          ...[-1, 1].map((side): WorldInstance => ({
            position: [0, 0.9, side * (length / 2 - 0.035)],
            scale: [width, 1.75, 0.07],
          })),
        ]}
        tone="wall"
        color="#a68661"
        castShadow={false}
      />
      <WorldInstances
        items={shelfTiers.map((tier) => ({
          position: [0, tier, 0],
          scale: [width, 0.085, length],
        }))}
        tone="wall"
        color="#d4b689"
        castShadow={false}
      />
      {stockColors.map((color, batch) => (
        <WorldInstances
          key={color}
          items={shelfTiers.flatMap((tier, row) =>
            [-1, 1].flatMap((side) =>
              Array.from({ length: slots }, (_, slot): WorldInstance => ({
                position: [
                  side * width * 0.26,
                  tier + 0.155,
                  (slot + 0.5 - slots / 2) * (length / slots),
                ],
                scale: [
                  width * 0.33,
                  0.17 + ((batch + assortment + row) % 3) * 0.045,
                  (length / slots) * 0.77,
                ],
              })).filter(
                (_, slot) =>
                  (slot + row + assortment + (side > 0 ? 2 : 0)) % stockColors.length === batch,
              ),
            ),
          )}
          tone="wall"
          color={color}
          castShadow={false}
        />
      ))}
    </>
  );
}
