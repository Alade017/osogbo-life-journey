import { useEffect } from "react";
import { X } from "lucide-react";
import { formatNaira } from "@/lib/game";
import { MONEY_PACKS, gameMoneyFor } from "@/lib/game-money-packs";
import { closeTopUpSheet, useTopUpSheetOpen } from "@/components/game/top-up-sheet-store";
import "@/components/ui/bottom-sheet.css";
import "@/components/game/phone/phone-wallet-app.css";

/** Top-up bottom sheet. Rendered once by the game shell, so it opens like the other sheets. */
export function TopUpSheet() {
  const isOpen = useTopUpSheetOpen();

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeTopUpSheet();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <section
      className="app-bottom-sheet pw-topup"
      role="dialog"
      aria-modal="true"
      aria-label="Top up wallet"
    >
      <header className="pw-topup-head">
        <div>
          <p className="pw-topup-eyebrow">Wallet</p>
          <h2>Top up wallet</h2>
        </div>
        <button type="button" aria-label="Close top up" onClick={closeTopUpSheet}>
          <X size={18} aria-hidden="true" />
        </button>
      </header>
      <ul className="pw-packs">
        {MONEY_PACKS.map((pack) => (
          <li key={pack.id}>
            <span className="pw-pack-copy">
              <strong>+{formatNaira(gameMoneyFor(pack.realNaira))}</strong>
              <small>In-game currency</small>
            </span>
            <button type="button" className="pw-price" disabled>
              {formatNaira(pack.realNaira)}
            </button>
          </li>
        ))}
      </ul>
      <p className="pw-note">Payment methods will be added later. Nothing is charged here.</p>
    </section>
  );
}
