import { BankPinField } from "@/components/game/phone/BankPinField";
import { amountFromResult, depositDoneMessage, withdrawDoneMessage } from "@/lib/bank-messages";
import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowDownLeft, ArrowUpRight, Info, Landmark } from "lucide-react";
import { toast } from "sonner";
import { q, rpc, formatNaira, useGameAction } from "@/lib/game";
import { amountError, moneySummary, transactionTitle } from "@/lib/economy-service";
import { pageMeta } from "@/lib/seo";
import { EmptyState, LoadingState, PageHeader } from "@/components/game/ui";
import { TransactionListSkeleton } from "@/components/game/loading-skeletons";

export const Route = createFileRoute("/_authenticated/_game/wallet")({
  head: () => pageMeta("Wallet", "Manage your in-game cash and bank balance."),
  component: WalletPage,
});

function WalletPage() {
  const [amount, setAmount] = useState("");
  const { data: wallet, isLoading } = useQuery(q.wallet());
  const { data: txs, isLoading: transactionsLoading } = useQuery(q.transactions());
  const { data: character } = useQuery(q.character());
  const {
    data: bankAccount,
    isLoading: bankAccountLoading,
    isError: bankAccountError,
  } = useQuery(q.bankAccount());
  const { data: places } = useQuery(q.places());
  const { data: locations } = useQuery(q.locations());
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
  const funds = moneySummary(wallet?.balance, wallet?.bank_balance);
  const deposit = useGameAction(rpc.depositCash, {
    onSuccess: (result) =>
      toast.success(depositDoneMessage(amountFromResult(result, numericAmount))),
  });
  const [withdrawPin, setWithdrawPin] = useState("");
  const withdraw = useGameAction(
    (args: { amount: number; pin: string }) => rpc.withdrawCash(args.amount, args.pin),
    {
      onSuccess: (result) =>
        toast.success(withdrawDoneMessage(amountFromResult(result, numericAmount))),
    },
  );
  const numericAmount = Number(amount);
  const transferError = amount ? amountError(numericAmount) : null;
  const depositError = amount ? amountError(numericAmount, funds.cash) : null;
  const withdrawError = amount ? amountError(numericAmount, funds.bank) : null;

  function submitTransfer(action: typeof deposit, available: number) {
    const error = amountError(numericAmount, available);
    if (error) return;
    action.mutate(numericAmount, { onSuccess: () => setAmount("") });
  }

  function submitWithdraw(available: number) {
    const error = amountError(numericAmount, available);
    if (error) return;
    if (!/^[0-9]{4}$/.test(withdrawPin)) return;
    withdraw.mutate(
      { amount: numericAmount, pin: withdrawPin },
      {
        onSuccess: () => {
          setAmount("");
          setWithdrawPin("");
        },
      },
    );
  }

  if (isLoading) return <LoadingState />;

  return (
    <div className="wallet-page space-y-5">
      <PageHeader
        eyebrow="YOUR FINANCES"
        title="Bank & wallet"
        right={
          <Link
            to="/businesses"
            search={{ mode: "invest" }}
            className="text-sm font-semibold text-primary"
          >
            Businesses & investments
          </Link>
        }
      />
      <div className="game-panel flex items-start gap-2 bg-sun p-3 text-sm">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <p>All balances are virtual in-game currency. They have no real-world value.</p>
      </div>
      <div className="wallet-balance-grid grid gap-4 sm:grid-cols-3">
        <div className="game-panel wallet-balance-primary border-l-4 border-l-primary p-5">
          <p className="text-sm font-semibold text-muted-foreground">Cash</p>
          <p className="font-display text-3xl font-bold text-primary">{formatNaira(funds.cash)}</p>
        </div>
        <div className="game-panel p-5">
          <p className="text-sm font-semibold text-muted-foreground">Bank balance</p>
          <p className="font-display text-3xl font-bold">{formatNaira(funds.bank)}</p>
        </div>
        <div className="game-panel p-5">
          <p className="text-sm font-semibold text-muted-foreground">Total funds</p>
          <p className="font-display text-3xl font-bold">{formatNaira(funds.total)}</p>
        </div>
      </div>

      <section className="game-panel space-y-4 p-5" aria-labelledby="bank-services-heading">
        <div className="flex items-center gap-2">
          <Landmark className="h-5 w-5 text-primary" />
          <h2 id="bank-services-heading" className="font-display text-xl font-bold">
            Bank services
          </h2>
        </div>
        {bankAvailable && bankAccountError ? (
          <p role="alert" className="text-sm text-destructive">
            Bank account status could not be loaded. Reconnect and try again.
          </p>
        ) : bankAvailable && bankAccount ? (
          <>
            <label className="block text-sm font-semibold" htmlFor="transfer-amount">
              Transfer amount
            </label>
            <input
              id="transfer-amount"
              className="w-full rounded-lg border-2 border-edge bg-background px-3 py-2"
              type="number"
              min="1"
              step="1"
              inputMode="numeric"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder="Enter whole Naira amount"
              aria-invalid={!!transferError}
              aria-describedby="wallet-transfer-help"
            />
            <p
              id="wallet-transfer-help"
              className={`wallet-transfer-help text-xs ${transferError ? "text-destructive" : "text-muted-foreground"}`}
            >
              {transferError ??
                "Enter a whole naira amount to move money between cash and your bank."}
            </p>
            <BankPinField value={withdrawPin} onChange={setWithdrawPin} />
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                className="wallet-action-primary rounded-lg border-2 border-edge bg-primary px-4 py-2 font-bold text-primary-foreground disabled:opacity-50"
                disabled={!amount || !!depositError || deposit.isPending}
                onClick={() => submitTransfer(deposit, funds.cash)}
              >
                Deposit cash
              </button>
              <button
                type="button"
                className="wallet-action-secondary rounded-lg border-2 border-edge bg-secondary px-4 py-2 font-bold disabled:opacity-50"
                disabled={!amount || !!withdrawError || withdraw.isPending}
                onClick={() => submitWithdraw(funds.bank)}
              >
                Withdraw cash
              </button>
            </div>
            {amount && !transferError && (depositError || withdrawError) && (
              <p className="wallet-transfer-limits text-xs text-muted-foreground" role="status">
                {depositError && "Deposit exceeds available cash."}
                {depositError && withdrawError && " "}
                {withdrawError && "Withdrawal exceeds your bank balance."}
              </p>
            )}
            <p className="text-xs text-muted-foreground">Each transfer takes 3 minutes in game.</p>
          </>
        ) : bankAvailable && bankAccountLoading ? (
          <p role="status" className="text-sm text-muted-foreground">
            Checking your bank account…
          </p>
        ) : bankAvailable ? (
          <p className="text-sm text-muted-foreground">
            Open a bank account with a teller before transferring money.{" "}
            {currentLocation?.type === "bank" ? (
              <Link
                className="font-semibold text-primary underline"
                to="/bank/$slug"
                params={{ slug: currentLocation.slug }}
              >
                Meet a teller
              </Link>
            ) : (
              <Link className="font-semibold text-primary underline" to="/map">
                Find a bank branch
              </Link>
            )}
            .
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">
            Visit a bank or ATM to transfer between cash and your bank balance.{" "}
            {currentLocation && (
              <Link className="font-semibold text-primary underline" to="/map">
                Open city map
              </Link>
            )}
          </p>
        )}
      </section>

      <details className="wallet-history-disclosure">
        <summary className="wallet-history-summary">Lifetime financial overview</summary>
        <div className="wallet-lifetime-grid grid gap-4 sm:grid-cols-2">
          <div className="game-panel p-5">
            <p className="text-sm font-semibold text-muted-foreground">Lifetime income</p>
            <p className="font-display text-2xl font-bold text-primary">
              {formatNaira(wallet?.total_income)}
            </p>
          </div>
          <div className="game-panel p-5">
            <p className="text-sm font-semibold text-muted-foreground">Lifetime expenses</p>
            <p className="font-display text-2xl font-bold text-clay">
              {formatNaira(wallet?.total_expenses)}
            </p>
          </div>
        </div>
      </details>

      <section aria-labelledby="transactions-heading">
        <h2 id="transactions-heading" className="mb-3 text-2xl font-bold">
          Recent transactions
        </h2>
        {transactionsLoading ? (
          <TransactionListSkeleton label="Loading recent transactions" />
        ) : !txs?.length ? (
          <EmptyState
            title="No transactions"
            body="Earn or spend money in the city to see activity here."
          />
        ) : (
          <ul className="game-panel wallet-transactions divide-y-2 divide-edge/10 p-0">
            {txs.map((transaction) => {
              const income = transaction.kind === "income";
              return (
                <li
                  key={transaction.id}
                  className="wallet-transaction-row flex items-center gap-3 p-4"
                >
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-lg border-2 border-edge ${income ? "bg-leaf" : "bg-clay text-clay-foreground"}`}
                  >
                    {income ? (
                      <ArrowDownLeft className="h-4 w-4" />
                    ) : (
                      <ArrowUpRight className="h-4 w-4" />
                    )}
                  </span>
                  <div className="wallet-transaction-info min-w-0 flex-1">
                    <p className="truncate font-semibold">
                      {transactionTitle(
                        transaction.transaction_type,
                        transaction.description,
                        transaction.category,
                      )}
                    </p>
                    <details className="wallet-transaction-details">
                      <summary>Transaction details</summary>
                      <div className="wallet-transaction-meta">
                        {transaction.description && <p>{transaction.description}</p>}
                        <p>Account: {transaction.account}</p>
                        <p>Date: {new Date(transaction.created_at).toLocaleString("en-NG")}</p>
                      </div>
                    </details>
                  </div>
                  <div className="wallet-transaction-amount text-right">
                    <p
                      className={`font-display font-bold ${
                        income
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-red-600 dark:text-red-400"
                      }`}
                    >
                      {income ? "+" : "−"}
                      {formatNaira(Math.abs(Number(transaction.amount)))}
                    </p>
                    {transaction.balance_after !== null && (
                      <p className="text-xs text-muted-foreground">
                        Balance {formatNaira(transaction.balance_after)}
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
