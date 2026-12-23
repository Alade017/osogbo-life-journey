/** Real-money top-ups for the in-game wallet. Rates and pack sizes are placeholders until the payment flow is agreed. */
export const GAME_MONEY_PER_REAL_NAIRA = 100;

export const MONEY_PACKS = [
  { id: "pack-1000", realNaira: 1000 },
  { id: "pack-5000", realNaira: 5000 },
  { id: "pack-10000", realNaira: 10000 },
  { id: "pack-20000", realNaira: 20000 },
] as const;

export function gameMoneyFor(realNaira: number): number {
  return Math.round(realNaira * GAME_MONEY_PER_REAL_NAIRA);
}
