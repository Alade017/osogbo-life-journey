import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Wallet } from "lucide-react";
import { formatNairaShort, q } from "@/lib/game";

// Status bar shown over destination scenes: wallet only. Location pills are not shown in the game.
export function VenueStatusBar() {
  const { data: wallet } = useQuery(q.wallet());
  const balance = formatNairaShort(wallet?.balance ?? 0);

  return (
    <div className="home-dashboard venue-status-bar">
      <header className="hd-status" aria-label="Venue status">
        <div className="hd-status-actions">
          <Link to="/wallet" className="hd-balance" aria-label={`Wallet ${balance}`}>
            <Wallet size={24} aria-hidden="true" />
            <span>{balance}</span>
          </Link>
        </div>
      </header>
    </div>
  );
}
