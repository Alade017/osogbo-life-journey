import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { MapPin, Wallet } from "lucide-react";
import { formatNaira, q } from "@/lib/game";

// Status bar shown over destination scenes: place and wallet only. Notifications and settings are not shown here.
export function VenueStatusBar({ name }: { name: string }) {
  const { data: wallet } = useQuery(q.wallet());
  const balance = formatNaira(wallet?.balance ?? 0);

  return (
    <div className="home-dashboard venue-status-bar">
      <header className="hd-status" aria-label="Venue status">
        <div className="hd-area">
          <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="hd-area-copy">
            <h2 className="truncate font-bold">{name}</h2>
          </span>
        </div>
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
