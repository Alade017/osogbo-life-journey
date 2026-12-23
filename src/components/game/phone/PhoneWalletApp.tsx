import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowUpRight,
  Clock,
  Eye,
  EyeOff,
  FileText,
  HandCoins,
  Landmark,
  Lock,
  Plus,
  Wallet,
  X,
} from "lucide-react";
import { formatNaira, q } from "@/lib/game";
import { GAME_MONEY_PER_REAL_NAIRA, MONEY_PACKS, gameMoneyFor } from "@/lib/game-money-packs";
import { formatSignedAmount, directionTextClass } from "@/lib/transaction-direction";
import { walletCashInHistory } from "@/lib/wallet-history";
import { PhoneBankApp } from "@/components/game/phone/PhoneBankApp";
import "@/components/ui/bottom-sheet.css";
import "./phone-wallet-app.css";

type WalletView = "home" | "bank" | "history";

const STACK = [
  { label: "CAC certificate", tone: "violet" },
  { label: "C of O", tone: "amber" },
  { label: "Driver's licence", tone: "royal" },
] as const;

const DOCUMENTS = [
  "CAC certificate",
  "C of O",
  "Driver's licence",
  "NIN slip",
  "University degree",
  "Marriage certificate",
  "Nigerian passport",
] as const;

function formatWhen(value: string) {
  return new Date(value).toLocaleDateString("en-NG", { hour: "2-digit", minute: "2-digit" });
}

function WalletBack({ onBack, label = "Wallet" }: { onBack: () => void; label?: string }) {
  return (
    <button type="button" className="pw-back" onClick={onBack}>
      <ArrowLeft size={16} aria-hidden="true" /> {label}
    </button>
  );
}

export function PhoneWalletApp() {
  const [view, setView] = useState<WalletView>("home");
  const [hidden, setHidden] = useState(true);
  const [topUpOpen, setTopUpOpen] = useState(false);
  const wallet = useQuery(q.wallet());
  const txs = useQuery(q.transactions());

  useEffect(() => {
    if (!topUpOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setTopUpOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [topUpOpen]);

  if (view === "bank") {
    return (
      <div className="pw-root">
        <WalletBack onBack={() => setView("home")} />
        <PhoneBankApp />
      </div>
    );
  }

  const cash = wallet.data?.balance ?? 0;
  const bank = wallet.data?.bank_balance ?? 0;
  const total = cash + bank;

  if (view === "history") {
    const cashIn = walletCashInHistory(txs.data ?? []);
    return (
      <div className="pw-root">
        <WalletBack onBack={() => setView("home")} />
        <h2 className="pw-title">Wallet history</h2>
        <p className="pw-muted">
          Money that came into your cash from the game. Bank activity is in the Bank app.
        </p>
        {cashIn.length === 0 ? (
          <p className="pw-muted">No money has come into your cash yet.</p>
        ) : (
          <ul className="pw-list">
            {cashIn.map((tx) => (
              <li key={tx.id}>
                <span className="pw-row-text">
                  <b>{tx.description || tx.kind}</b>
                  <small>{formatWhen(tx.created_at)}</small>
                </span>
                <span className={`pw-amount ${directionTextClass(tx)}`}>
                  {hidden ? "••••" : formatSignedAmount(tx, formatNaira)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  const actions = [
    { label: "Send", icon: ArrowUpRight, onClick: () => setView("bank") },
    { label: "Bank", icon: Landmark, onClick: () => setView("bank") },
    { label: "History", icon: Clock, onClick: () => setView("history") },
    { label: "Top up", icon: Plus, onClick: () => setTopUpOpen(true) },
  ];
  const recent = (txs.data ?? []).slice(0, 4);

  return (
    <div className="pw-root">
      <header className="pw-head">
        <h2 className="pw-title">Wallet</h2>
        <button
          type="button"
          className="pw-icon-btn"
          aria-label={hidden ? "Show balance" : "Hide balance"}
          onClick={() => setHidden((value) => !value)}
        >
          {hidden ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
        </button>
      </header>

      <section className="pw-balance" aria-label="Total balance">
        <span>Total balance</span>
        <strong>{hidden ? "₦ ••••••" : formatNaira(total)}</strong>
        <div className="pw-split">
          <div>
            <small>Bank</small>
            <b>{hidden ? "••••" : formatNaira(bank)}</b>
          </div>
          <div>
            <small>At hand</small>
            <b>{hidden ? "••••" : formatNaira(cash)}</b>
          </div>
        </div>
      </section>

      <nav className="pw-actions" aria-label="Wallet actions">
        {actions.map((action) => (
          <button key={action.label} type="button" onClick={action.onClick}>
            <span>
              <action.icon size={18} aria-hidden="true" />
            </span>
            {action.label}
          </button>
        ))}
      </nav>

      <section className="pw-section">
        <h3>Documents</h3>
        <div className="pw-stack" aria-label="Your documents">
          {STACK.map((doc, index) => (
            <div
              key={doc.label}
              className={`pw-stack-card pw-stack-${doc.tone}`}
              style={{ top: index * 34 }}
            >
              <FileText size={16} aria-hidden="true" />
              <span>{doc.label}</span>
            </div>
          ))}
        </div>
        <ul className="pw-docs">
          {DOCUMENTS.map((doc) => (
            <li key={doc}>
              <FileText size={16} aria-hidden="true" />
              <span>{doc}</span>
              <small>Not yet created</small>
            </li>
          ))}
        </ul>
      </section>

      <section className="pw-section">
        <h3>Accounts</h3>
        <ul className="pw-list">
          <li>
            <span className="pw-row-icon">
              <Wallet size={16} aria-hidden="true" />
            </span>
            <span className="pw-row-text">
              <b>Cash</b>
              <small>Spend and send</small>
            </span>
            <span className="pw-amount">{hidden ? "••••" : formatNaira(cash)}</span>
          </li>
          <li>
            <span className="pw-row-icon">
              <Landmark size={16} aria-hidden="true" />
            </span>
            <span className="pw-row-text">
              <b>Bank savings</b>
              <small>Kept safe in your bank</small>
            </span>
            <span className="pw-amount">{hidden ? "••••" : formatNaira(bank)}</span>
          </li>
        </ul>
      </section>

      <section className="pw-section">
        <h3>Recent</h3>
        {recent.length === 0 ? (
          <p className="pw-muted">No transactions recorded yet.</p>
        ) : (
          <ul className="pw-list">
            {recent.map((tx) => (
              <li key={tx.id}>
                <span className="pw-row-text">
                  <b>{tx.description || tx.kind}</b>
                  <small>{formatWhen(tx.created_at)}</small>
                </span>
                <span className={`pw-amount ${directionTextClass(tx)}`}>
                  {hidden ? "••••" : formatSignedAmount(tx, formatNaira)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="pw-section">
        <h3>Security</h3>
        <ul className="pw-list">
          <li>
            <span className="pw-row-icon">
              <Lock size={16} aria-hidden="true" />
            </span>
            <span className="pw-row-text">
              <b>Transaction PIN</b>
              <small>Not set yet</small>
            </span>
            <span className="pw-soon">Coming soon</span>
          </li>
          <li>
            <span className="pw-row-icon">
              <HandCoins size={16} aria-hidden="true" />
            </span>
            <span className="pw-row-text">
              <b>Request money</b>
              <small>Ask someone to pay you</small>
            </span>
            <span className="pw-soon">Coming soon</span>
          </li>
        </ul>
      </section>

      {topUpOpen && (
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
            <button type="button" aria-label="Close top up" onClick={() => setTopUpOpen(false)}>
              <X size={18} aria-hidden="true" />
            </button>
          </header>
          <p className="pw-topup-balance">
            <span>Balance</span>
            <strong>{formatNaira(cash)}</strong>
          </p>
          <p className="pw-topup-rate">
            <span>Exchange rate</span>
            <strong>₦1 = {formatNaira(GAME_MONEY_PER_REAL_NAIRA)}</strong>
          </p>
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
      )}
    </div>
  );
}
