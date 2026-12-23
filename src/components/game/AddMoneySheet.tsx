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
      <header className="add-money-head">
        <div>
          <p className="add-money-eyebrow">Osogbo Life / Wallet</p>
          <h2>Add money</h2>
        </div>
        <button type="button" aria-label="Close add money" onClick={onClose}>
          <X size={18} aria-hidden="true" />
        </button>
      </header>

      <div className="add-money-card">
        <div className="add-money-card-top">
          <span>Total game balance</span>
          <Wallet size={18} aria-hidden="true" />
        </div>
        <strong className="add-money-balance">{formatNaira(balance)}</strong>
        <div className="add-money-card-rate">
          <span>Exchange rate</span>
          <strong>₦1 = {formatNaira(GAME_MONEY_PER_REAL_NAIRA)}</strong>
        </div>
        <button type="button" className="add-money-cta" disabled>
          Payments coming soon
        </button>
      </div>

      <h3 className="add-money-section">Select a top-up package</h3>
      <ul className="add-money-packs">
        {MONEY_PACKS.map((pack) => (
          <li key={pack.id} className="add-money-pack">
            <span className="add-money-pack-copy">
              <small>Pay {formatNaira(pack.realNaira)}</small>
              <strong>{formatNaira(gameMoneyFor(pack.realNaira))}</strong>
              <small>In-game currency</small>
            </span>
            <span className="add-money-soon">Coming soon</span>
          </li>
        ))}
      </ul>

      <p className="add-money-note">Secure game economy · Nothing is charged from this screen</p>
    </section>
  );
}
