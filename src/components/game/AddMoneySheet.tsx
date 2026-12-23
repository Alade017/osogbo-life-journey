import { useEffect } from "react";
import { Wallet, X } from "lucide-react";
import { formatNaira } from "@/lib/game";
import { GAME_MONEY_PER_REAL_NAIRA, MONEY_PACKS, gameMoneyFor } from "@/lib/game-money-packs";
import "@/components/ui/bottom-sheet.css";
import "./add-money-sheet.css";

export function AddMoneySheet({ balance, onClose }: { balance: number; onClose: () => void }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <section
      className="app-bottom-sheet add-money-sheet"
      role="dialog"
      aria-modal="true"
      aria-label="Add money"
    >
      <header className="add-money-hero">
        <div className="add-money-hero-top">
          <span className="add-money-icon" aria-hidden="true">
            <Wallet size={18} />
          </span>
          <button type="button" aria-label="Close add money" onClick={onClose}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <h2>Add money</h2>
        <p className="add-money-balance">
          <span>Current balance</span>
          <strong>{formatNaira(balance)}</strong>
        </p>
        <p className="add-money-rate">
          <span>Exchange rate</span>
          <strong>₦1 = {formatNaira(GAME_MONEY_PER_REAL_NAIRA)} in game</strong>
        </p>
      </header>

      <ul className="add-money-packs">
        {MONEY_PACKS.map((pack) => (
          <li key={pack.id} className="add-money-pack">
            <span className="add-money-pack-copy">
              <small>Pay {formatNaira(pack.realNaira)}</small>
              <strong>{formatNaira(gameMoneyFor(pack.realNaira))}</strong>
              <small>in game money</small>
            </span>
            <button type="button" disabled>
              Coming soon
            </button>
          </li>
        ))}
      </ul>

      <p className="add-money-note">
        Payment methods will be added later. Nothing is charged from this screen.
      </p>
    </section>
  );
}
