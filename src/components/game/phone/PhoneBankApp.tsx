import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  Landmark,
  ArrowDownLeft,
  ArrowUpRight,
  History,
  KeyRound,
  Send,
  MessageSquareWarning,
  Wifi,
  WifiOff,
} from "lucide-react";
import { toast } from "sonner";
import { formatNaira, q, rpc, useGameAction } from "@/lib/game";
import { amountError } from "@/lib/economy-service";
import { formatSignedAmount, directionTextClass } from "@/lib/transaction-direction";
import { bankHistory } from "@/lib/wallet-history";
import { BankPinField } from "@/components/game/phone/BankPinField";
import { PhoneBankPinPanel } from "@/components/game/phone/PhoneBankPinPanel";
import { PhoneAppLoader } from "@/components/game/phone/PhoneAppLoader";
import { PhoneBankTransferPanel } from "@/components/game/phone/PhoneBankTransferPanel";
import { PhoneBankComplaintsPanel } from "@/components/game/phone/PhoneBankComplaintsPanel";

type NetworkConnection = EventTarget & {
  effectiveType?: string;
  saveData?: boolean;
};

function readNetworkStatus() {
  if (typeof navigator === "undefined") return { online: true, limited: false };
  const connection = (navigator as Navigator & { connection?: NetworkConnection }).connection;
  return {
    online: navigator.onLine,
    limited:
      connection?.saveData === true ||
      connection?.effectiveType === "slow-2g" ||
      connection?.effectiveType === "2g",
  };
}

export function PhoneBankApp() {
  const [tab, setTab] = useState<
    "overview" | "deposit" | "withdraw" | "transfer" | "complaints" | "history" | "pin"
  >("overview");
  const [pin, setPin] = useState("");
  const [amount, setAmount] = useState("");
  const [network, setNetwork] = useState(readNetworkStatus);
  const [transferNeedsRefresh, setTransferNeedsRefresh] = useState(false);
  const [transferNotice, setTransferNotice] = useState<{
    kind: "success" | "error" | "info";
    message: string;
  } | null>(null);
  const wallet = useQuery(q.wallet());
  const txs = useQuery(q.transactions());
  const { data: character, isLoading: characterLoading } = useQuery(q.character());
  const bankAccountQuery = useQuery({ ...q.bankAccount(), enabled: network.online });
  const { data: places, isLoading: placesLoading } = useQuery(q.places());
  const { data: locations, isLoading: locationsLoading } = useQuery(q.locations());
  const { data: walletData } = wallet;
  const { data: transactions, isLoading: transactionsLoading } = txs;
  const bankTxs = bankHistory(transactions ?? []);
  const currentLocation = locations?.find(
    (location) => location.id === character?.current_location_id,
  );
  const bankAvailable =
    currentLocation?.type === "bank" ||
    (places?.some(
      (place) =>
        place.location_id === currentLocation?.id && ["bank", "atm"].includes(place.category),
    ) ??
      false);
  const bankStatusLoading =
    characterLoading ||
    placesLoading ||
    locationsLoading ||
    (network.online && bankAccountQuery.isLoading);
  const bankAccount = bankAccountQuery.data;

  useEffect(() => {
    const connection = (navigator as Navigator & { connection?: NetworkConnection }).connection;
    const update = () => setNetwork(readNetworkStatus());
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    connection?.addEventListener("change", update);
    update();
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
      connection?.removeEventListener("change", update);
    };
  }, []);

  const deposit = useGameAction(rpc.depositCash, {
    onSuccess: () => {
      setAmount("");
      setTab("overview");
      setTransferNeedsRefresh(false);
      setTransferNotice({ kind: "success", message: "Deposit confirmed by the game server." });
    },
    onError: (err) => {
      setTransferNeedsRefresh(true);
      setTransferNotice({
        kind: "error",
        message: `${err.message} Refresh your account and transaction history before starting another transfer. No automatic retry was made.`,
      });
    },
  });

  const withdraw = useGameAction(
    (args: { amount: number; pin: string }) => rpc.withdrawCash(args.amount, args.pin),
    {
      onSuccess: () => {
        setAmount("");
        setTab("overview");
        setTransferNeedsRefresh(false);
        setTransferNotice({ kind: "success", message: "Withdrawal confirmed by the game server." });
      },
      onError: (err) => {
        setTransferNeedsRefresh(true);
        setTransferNotice({
          kind: "error",
          message: `${err.message} Refresh your account and transaction history before starting another transfer. No automatic retry was made.`,
        });
      },
    },
  );

  const numAmount = Number(amount);
  const cashBalance = walletData?.balance ?? 0;
  const bankBalance = walletData?.bank_balance ?? 0;
  const totalNetWorth = cashBalance + bankBalance;

  const handleDeposit = () => {
    if (
      !network.online ||
      !bankAccount ||
      deposit.isPending ||
      withdraw.isPending ||
      transferNeedsRefresh
    )
      return;
    const err = amountError(numAmount, cashBalance);
    if (err) {
      setTransferNotice({ kind: "error", message: err });
      toast.error(err);
      return;
    }
    setTransferNotice(null);
    deposit.mutate(numAmount);
  };

  const handleWithdraw = () => {
    if (
      !network.online ||
      !bankAccount ||
      deposit.isPending ||
      withdraw.isPending ||
      transferNeedsRefresh
    )
      return;
    const err = amountError(numAmount, bankBalance);
    if (err) {
      setTransferNotice({ kind: "error", message: err });
      toast.error(err);
      return;
    }
    if (!/^[0-9]{4}$/.test(pin)) {
      setTransferNotice({ kind: "error", message: "Enter your 4-digit transaction PIN" });
      return;
    }
    setTransferNotice(null);
    withdraw.mutate({ amount: numAmount, pin });
  };

  const refreshAfterTransferError = async () => {
    if (!network.online || deposit.isPending || withdraw.isPending) return;
    const [walletResult, transactionsResult] = await Promise.all([wallet.refetch(), txs.refetch()]);
    if (walletResult.isError || transactionsResult.isError) {
      setTransferNotice({
        kind: "error",
        message: "Account refresh failed. Reconnect and refresh before making another transfer.",
      });
      return;
    }
    setAmount("");
    setTab("history");
    setTransferNeedsRefresh(false);
    setTransferNotice({
      kind: "info",
      message: "Account and history refreshed. Review the latest transaction before continuing.",
    });
  };

  const transferPending = deposit.isPending || withdraw.isPending;

  return (
    <div className="phone-sub-app" role="region" aria-label="Bank and Finances">
      <div className="space-y-2 border-b border-border bg-card px-3 py-2" aria-live="polite">
        {wallet.isLoading && (
          <p className="text-sm text-muted-foreground" role="status">
            Loading account balances…
          </p>
        )}
        {wallet.isError && !walletData && (
          <p className="text-sm font-semibold text-destructive" role="alert">
            Account balances could not be loaded. Reconnect and try refreshing the bank app.
          </p>
        )}
        {!bankStatusLoading && !bankAvailable && (
          <p className="text-sm font-semibold text-muted-foreground" role="status">
            Opening an account and complaints need a bank branch visit. Deposits, withdrawals,
            transfers and history work from your phone.{" "}
            <Link to="/map" className="text-primary underline">
              Find a bank on the map
            </Link>
            .
          </p>
        )}
        {bankAccountQuery.isError && (
          <p className="text-sm font-semibold text-destructive" role="alert">
            Bank account status could not be loaded. Reconnect and refresh before transferring.
          </p>
        )}
        {!bankStatusLoading &&
          network.online &&
          bankAvailable &&
          !bankAccount &&
          !bankAccountQuery.isError && (
            <p className="text-sm font-semibold text-muted-foreground" role="status">
              Open a bank account with a teller before transferring money.{" "}
              {currentLocation?.type === "bank" ? (
                <Link
                  to="/bank/$slug"
                  params={{ slug: currentLocation.slug }}
                  className="text-primary underline"
                >
                  Meet a teller
                </Link>
              ) : (
                <Link to="/map" className="text-primary underline">
                  Find a bank branch
                </Link>
              )}
              .
            </p>
          )}
        {!network.online ? (
          <p
            className="flex items-center gap-2 text-sm font-semibold text-destructive"
            role="status"
          >
            <WifiOff className="h-4 w-4" aria-hidden="true" />
            Offline. Cached account data remains visible; bank transfers are disabled.
          </p>
        ) : network.limited ? (
          <p className="flex items-center gap-2 text-sm font-semibold text-amber-700" role="status">
            <Wifi className="h-4 w-4" aria-hidden="true" />
            Low network detected. Transfers are server-confirmed; avoid resubmitting while they
            process.
          </p>
        ) : null}
        {transferPending && (
          <p className="text-sm font-semibold" role="status">
            Transfer pending server confirmation. Keep this page open; do not submit it again.
          </p>
        )}
        {transferNotice && (
          <p
            className={`text-sm font-semibold ${
              transferNotice.kind === "error"
                ? "text-destructive"
                : transferNotice.kind === "success"
                  ? "text-emerald-700"
                  : "text-muted-foreground"
            }`}
            role={transferNotice.kind === "error" ? "alert" : "status"}
          >
            {transferNotice.message}
          </p>
        )}
        {transferNeedsRefresh && (
          <button
            type="button"
            onClick={() => void refreshAfterTransferError()}
            disabled={!network.online || wallet.isFetching || txs.isFetching}
            className="rounded-md border border-border bg-background px-3 py-1.5 text-xs font-bold disabled:opacity-50"
          >
            {wallet.isFetching || txs.isFetching
              ? "Refreshing account…"
              : "Refresh account and transaction history"}
          </button>
        )}
      </div>
      <div className="phone-sub-header">
        <div className="phone-segmented-tabs">
          <button
            type="button"
            className={tab === "overview" ? "is-active" : ""}
            onClick={() => setTab("overview")}
          >
            <Landmark className="h-4 w-4" aria-hidden="true" />
            <span>Overview</span>
          </button>
          <button
            type="button"
            className={tab === "deposit" ? "is-active" : ""}
            onClick={() => {
              setAmount("");
              setTab("deposit");
            }}
          >
            <ArrowDownLeft className="h-4 w-4" aria-hidden="true" />
            <span>Deposit</span>
          </button>
          <button
            type="button"
            className={tab === "withdraw" ? "is-active" : ""}
            onClick={() => {
              setAmount("");
              setTab("withdraw");
            }}
          >
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            <span>Withdraw</span>
          </button>
          <button
            type="button"
            className={tab === "transfer" ? "is-active" : ""}
            onClick={() => {
              setAmount("");
              setTab("transfer");
            }}
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            <span>Transfer</span>
          </button>
          <button
            type="button"
            className={tab === "complaints" ? "is-active" : ""}
            onClick={() => setTab("complaints")}
          >
            <MessageSquareWarning className="h-4 w-4" aria-hidden="true" />
            <span>Complaints</span>
          </button>
          <button
            type="button"
            className={tab === "history" ? "is-active" : ""}
            onClick={() => setTab("history")}
          >
            <History className="h-4 w-4" aria-hidden="true" />
            <span>History</span>
          </button>
          <button
            type="button"
            className={tab === "pin" ? "is-active" : ""}
            onClick={() => setTab("pin")}
          >
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            <span>PIN</span>
          </button>
        </div>
      </div>

      <div className="phone-sub-content">
        {tab === "overview" ? (
          <div className="space-y-4 p-3">
            {/* Wealth Summary Card */}
            <div className="phone-card p-4 bg-linear-to-br from-blue-900/40 to-slate-900/60 border-blue-500/30 text-white space-y-3">
              <div className="flex items-center justify-between text-xs opacity-80">
                <span>{bankAccount?.branch_name ?? "Osun Bank"}</span>
                <span className="font-semibold uppercase tracking-wider">
                  {bankAccount ? "Account Active" : "Account Not Open"}
                </span>
              </div>
              {bankAccount && (
                <p className="phone-bank-account-number">
                  <span>Account number :</span>
                  <strong>{bankAccount.account_number}</strong>
                </p>
              )}
              <div>
                <span className="text-xs text-blue-200">Total Net Worth</span>
                <h3 className="text-2xl font-black">{formatNaira(totalNetWorth)}</h3>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/10 text-xs">
                <div>
                  <span className="opacity-70 block text-[11px]">Bank Savings</span>
                  <strong className="text-sm font-bold text-emerald-400">
                    {formatNaira(bankBalance)}
                  </strong>
                </div>
                <div>
                  <span className="opacity-70 block text-[11px]">Pocket Cash</span>
                  <strong className="text-sm font-bold text-amber-300">
                    {formatNaira(cashBalance)}
                  </strong>
                </div>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTab("deposit")}
                className="p-3 rounded-xl border border-border bg-card hover:bg-accent text-left transition-all space-y-1"
              >
                <span className="flex items-center gap-1.5 font-bold text-xs text-primary">
                  <ArrowDownLeft className="h-4 w-4" /> Deposit Cash
                </span>
                <p className="text-[11px] text-muted-foreground">
                  Save cash safely in your bank account
                </p>
              </button>

              <button
                type="button"
                onClick={() => setTab("withdraw")}
                className="p-3 rounded-xl border border-border bg-card hover:bg-accent text-left transition-all space-y-1"
              >
                <span className="flex items-center gap-1.5 font-bold text-xs text-primary">
                  <ArrowUpRight className="h-4 w-4" /> Withdraw Cash
                </span>
                <p className="text-[11px] text-muted-foreground">
                  Get pocket money for market shopping
                </p>
              </button>
            </div>

            {/* Recent Mini Statement */}
            <div className="phone-card p-3 space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-xs uppercase tracking-wider text-muted-foreground">
                  Recent Transactions
                </h4>
                <button
                  type="button"
                  onClick={() => setTab("history")}
                  className="text-xs font-bold text-primary hover:underline"
                >
                  View All
                </button>
              </div>

              {transactionsLoading ? (
                <PhoneAppLoader compact title="Loading recent transactions" />
              ) : transactions && transactions.length > 0 ? (
                <div className="space-y-2">
                  {transactions.slice(0, 4).map((tx) => (
                    <div
                      key={tx.id}
                      className="flex items-center justify-between text-xs py-1 border-b border-border/30 last:border-0"
                    >
                      <div>
                        <span className="font-semibold block truncate max-w-45">
                          {tx.description || tx.kind}
                        </span>
                        <small className="text-[10px] text-muted-foreground">
                          {new Date(tx.created_at).toLocaleDateString("en-NG", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </small>
                      </div>
                      <span className={`font-bold ${directionTextClass(tx)}`}>
                        {formatSignedAmount(tx, formatNaira)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground py-2 text-center">
                  No transactions recorded yet.
                </p>
              )}
            </div>
          </div>
        ) : tab === "deposit" ? (
          <div className="space-y-4 p-3">
            <div className="phone-card p-3 space-y-3">
              <div>
                <h4 className="font-bold text-sm">Deposit Cash to Bank</h4>
                <p className="text-xs text-muted-foreground">
                  Pocket Cash Available:{" "}
                  <strong className="text-foreground">{formatNaira(cashBalance)}</strong>
                </p>
              </div>

              <div>
                <label className="text-xs font-bold block mb-1">Amount (₦)</label>
                <input
                  type="number"
                  min={1}
                  max={cashBalance}
                  value={amount}
                  placeholder="e.g. 5000"
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full text-base font-bold px-3 py-2 rounded-lg border border-border bg-background outline-none"
                />
              </div>

              {/* Quick Preset Buttons */}
              <div className="grid grid-cols-4 gap-1.5">
                {[1000, 5000, 20000].map((preset) => (
                  <button
                    type="button"
                    key={preset}
                    disabled={cashBalance < preset}
                    onClick={() => setAmount(String(preset))}
                    className="py-1.5 rounded-lg border border-border bg-card hover:bg-accent text-xs font-semibold disabled:opacity-40"
                  >
                    +₦{preset.toLocaleString()}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={cashBalance <= 0}
                  onClick={() => setAmount(String(cashBalance))}
                  className="py-1.5 rounded-lg border border-primary bg-primary/10 text-primary text-xs font-bold disabled:opacity-40"
                >
                  All Cash
                </button>
              </div>

              <button
                type="button"
                disabled={
                  numAmount <= 0 ||
                  numAmount > cashBalance ||
                  !network.online ||
                  !bankAccount ||
                  bankStatusLoading ||
                  transferPending ||
                  transferNeedsRefresh
                }
                onClick={handleDeposit}
                className="w-full py-2.5 rounded-xl font-bold text-sm bg-primary text-primary-foreground hover:opacity-90 disabled:opacity-40 transition-all mt-2"
              >
                {deposit.isPending
                  ? "Depositing..."
                  : `Deposit ${amount ? formatNaira(numAmount) : "Funds"}`}
              </button>
            </div>
          </div>
        ) : tab === "withdraw" ? (
          <div className="space-y-4 p-3">
            <div className="phone-card p-3 space-y-3">
              <div>
                <h4 className="font-bold text-sm">Withdraw Cash to Pocket</h4>
                <p className="text-xs text-muted-foreground">
                  Bank Savings Available:{" "}
                  <strong className="text-foreground">{formatNaira(bankBalance)}</strong>
                </p>
              </div>

              <BankPinField value={pin} onChange={setPin} />

              <div>
                <label className="text-xs font-bold block mb-1">Amount (₦)</label>
                <input
                  type="number"
                  min={1}
                  max={bankBalance}
                  value={amount}
                  placeholder="e.g. 2000"
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full text-base font-bold px-3 py-2 rounded-lg border border-border bg-background outline-none"
                />
              </div>

              {/* Quick Preset Buttons */}
              <div className="grid grid-cols-4 gap-1.5">
                {[1000, 5000, 20000].map((preset) => (
                  <button
                    type="button"
                    key={preset}
                    disabled={bankBalance < preset}
                    onClick={() => setAmount(String(preset))}
                    className="py-1.5 rounded-lg border border-border bg-card hover:bg-accent text-xs font-semibold disabled:opacity-40"
                  >
                    +₦{preset.toLocaleString()}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={bankBalance <= 0}
                  onClick={() => setAmount(String(bankBalance))}
                  className="py-1.5 rounded-lg border border-primary bg-primary/10 text-primary text-xs font-bold disabled:opacity-40"
                >
                  All Savings
                </button>
              </div>

              <button
                type="button"
                disabled={
                  numAmount <= 0 ||
                  numAmount > bankBalance ||
                  !network.online ||
                  !bankAccount ||
                  bankStatusLoading ||
                  transferPending ||
                  transferNeedsRefresh
                }
                onClick={handleWithdraw}
                className="w-full py-2.5 rounded-xl font-bold text-sm bg-primary text-primary-foreground hover:opacity-90 disabled:opacity-40 transition-all mt-2"
              >
                {withdraw.isPending
                  ? "Withdrawing..."
                  : `Withdraw ${amount ? formatNaira(numAmount) : "Funds"}`}
              </button>
            </div>
          </div>
        ) : tab === "transfer" ? (
          <PhoneBankTransferPanel
            bankBalance={bankBalance}
            online={network.online}
            hasAccount={Boolean(bankAccount)}
          />
        ) : tab === "pin" ? (
          <PhoneBankPinPanel />
        ) : tab === "complaints" ? (
          <PhoneBankComplaintsPanel
            online={network.online}
            hasAccount={Boolean(bankAccount)}
            atBranch={currentLocation?.type === "bank"}
          />
        ) : (
          <div className="space-y-3 p-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground px-1">
              Bank Transaction History
            </h4>
            {transactionsLoading ? (
              <PhoneAppLoader compact title="Loading account transaction history" />
            ) : bankTxs.length > 0 ? (
              <div className="space-y-2">
                {bankTxs.map((tx) => (
                  <div
                    key={tx.id}
                    className="phone-card flex items-center justify-between p-3 gap-3"
                  >
                    <div className="min-w-0">
                      <strong className="text-xs font-bold block truncate">
                        {tx.description || tx.kind}
                      </strong>
                      <span className="text-[10px] text-muted-foreground">
                        {new Date(tx.created_at).toLocaleString("en-NG", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </span>
                    </div>
                    <span className={`text-xs font-bold flex-none ${directionTextClass(tx)}`}>
                      {formatSignedAmount(tx, formatNaira)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="phone-empty-state">
                <History className="h-8 w-8 text-muted-foreground mb-2" />
                <p className="text-xs text-muted-foreground">No bank transactions yet.</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
export default PhoneBankApp;
