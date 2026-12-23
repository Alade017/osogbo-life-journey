import { BankPinField } from "@/components/game/phone/BankPinField";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { formatNaira, rpc, useGameAction, type BankAccountLookup } from "@/lib/game";
import { amountError } from "@/lib/economy-service";
import {
  BANK_TRANSFER_FEE_PERCENT,
  BANK_TRANSFER_FEE_THRESHOLD,
  bankTransferFee,
  isBankAccountNumber,
} from "@/lib/bank-transfer";

type Props = {
  bankBalance: number;
  online: boolean;
  hasAccount: boolean;
};

export function PhoneBankTransferPanel({ bankBalance, online, hasAccount }: Props) {
  const [accountNumber, setAccountNumber] = useState("");
  const [amount, setAmount] = useState("");
  const [pin, setPin] = useState("");
  const [recipient, setRecipient] = useState<BankAccountLookup | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: "success" | "error"; message: string } | null>(null);
  // One request ID per payload: a retry of the same transfer reuses it, so the server cannot send twice.
  const requestRef = useRef<{ key: string; id: string } | null>(null);

  const lookup = useGameAction(rpc.lookupBankAccount, {
    onSuccess: (result) => {
      setRecipient(result);
      setLookupError(null);
    },
    onError: (err) => {
      setRecipient(null);
      setLookupError(err.message);
    },
  });

  const transfer = useGameAction(rpc.transferBankMoney, {
    onSuccess: (result) => {
      requestRef.current = null;
      setAmount("");
      setAccountNumber("");
      setRecipient(null);
      setNotice({
        kind: "success",
        message: result.duplicate
          ? "This transfer was already sent. Nothing was sent again."
          : `Sent ${formatNaira(result.amount)} to ${result.to_name}.${
              result.fee > 0 ? ` Transfer fee ${formatNaira(result.fee)}.` : ""
            }`,
      });
    },
    onError: (err) => {
      setNotice({
        kind: "error",
        message: `${err.message} Check your transaction history before sending again.`,
      });
    },
  });

  const numAmount = Number(amount);
  const fee = bankTransferFee(numAmount);
  const total = numAmount + fee;
  const transferPending = transfer.isPending;
  const amountProblem =
    amount === ""
      ? null
      : (amountError(numAmount) ??
        (total > bankBalance
          ? `This transfer and its ${formatNaira(fee)} fee are more than your bank savings.`
          : null));
  const canSend =
    online && hasAccount && recipient !== null && !transferPending && !lookup.isPending;

  const checkAccount = () => {
    if (!isBankAccountNumber(accountNumber)) {
      setLookupError("Enter the 10-digit account number.");
      return;
    }
    setLookupError(null);
    lookup.mutate(accountNumber);
  };

  const send = () => {
    if (!canSend || !recipient) return;
    const problem = amountError(numAmount) ?? amountProblem;
    if (problem) {
      setNotice({ kind: "error", message: problem });
      return;
    }
    const key = `${recipient.account_number}:${numAmount}`;
    const current = requestRef.current;
    const request = current?.key === key ? current : { key, id: crypto.randomUUID() };
    requestRef.current = request;
    setNotice(null);
    if (!/^[0-9]{4}$/.test(pin)) {
      setNotice({ kind: "error", message: "Enter your 4-digit transaction PIN" });
      return;
    }
    transfer.mutate({
      accountNumber: recipient.account_number,
      amount: numAmount,
      requestId: request.id,
      pin,
    });
  };

  return (
    <div className="space-y-4 p-3">
      <div className="phone-card p-3 space-y-3">
        <div>
          <h4 className="font-bold text-sm">Send From Bank Savings</h4>
          <p className="text-xs text-muted-foreground">
            Bank Savings Available:{" "}
            <strong className="text-foreground">{formatNaira(bankBalance)}</strong>. Transfers above{" "}
            {formatNaira(BANK_TRANSFER_FEE_THRESHOLD)} carry a {BANK_TRANSFER_FEE_PERCENT}% fee.
          </p>
        </div>

        <div>
          <label htmlFor="bank-transfer-account" className="text-xs font-bold block mb-1">
            Recipient account number
          </label>
          <div className="flex gap-2">
            <input
              id="bank-transfer-account"
              type="text"
              inputMode="numeric"
              maxLength={10}
              value={accountNumber}
              placeholder="10 digits"
              onChange={(e) => {
                setAccountNumber(e.target.value.replace(/\D/g, ""));
                setRecipient(null);
                setLookupError(null);
              }}
              className="flex-1 min-w-0 text-base font-bold px-3 py-2 rounded-lg border border-border bg-background outline-none"
            />
            <button
              type="button"
              disabled={!online || lookup.isPending || accountNumber.length !== 10}
              onClick={checkAccount}
              className="px-3 rounded-lg border border-primary bg-primary/10 text-primary text-xs font-bold disabled:opacity-40"
            >
              {lookup.isPending ? "Checking…" : "Check account"}
            </button>
          </div>
          {lookupError && (
            <p className="text-xs font-semibold text-destructive mt-1" role="alert">
              {lookupError}
            </p>
          )}
        </div>

        {recipient && (
          <div className="rounded-lg border border-border bg-background p-2 text-xs space-y-0.5">
            <p>
              Account holder: <strong>{recipient.holder_name}</strong>
            </p>
            <p>
              Bank: <strong>{recipient.bank_name}</strong>
            </p>
            <p className="text-muted-foreground">Account {recipient.account_number}</p>
          </div>
        )}

        <div>
          <label htmlFor="bank-transfer-amount" className="text-xs font-bold block mb-1">
            Amount (₦)
          </label>
          <input
            id="bank-transfer-amount"
            type="number"
            min={1}
            value={amount}
            placeholder="e.g. 5000"
            onChange={(e) => setAmount(e.target.value)}
            className="w-full text-base font-bold px-3 py-2 rounded-lg border border-border bg-background outline-none"
          />
        </div>

        {amount !== "" && numAmount > 0 && (
          <div className="text-xs space-y-0.5">
            <p>
              Transfer fee: <strong>{formatNaira(fee)}</strong>
              {fee === 0 && ` (fee applies above ${formatNaira(BANK_TRANSFER_FEE_THRESHOLD)})`}
            </p>
            <p>
              Total from bank savings: <strong>{formatNaira(total)}</strong>
            </p>
          </div>
        )}

        {amountProblem && amount !== "" && (
          <p className="text-xs font-semibold text-destructive" role="alert">
            {amountProblem}
          </p>
        )}

        <BankPinField value={pin} onChange={setPin} />

        <button
          type="button"
          disabled={!canSend || numAmount <= 0 || amountProblem !== null}
          onClick={send}
          className="w-full py-2.5 rounded-xl font-bold text-sm bg-primary text-primary-foreground hover:opacity-90 disabled:opacity-40 transition-all mt-2"
        >
          {transferPending
            ? "Sending…"
            : `Send ${amount && numAmount > 0 ? formatNaira(numAmount) : "Money"}`}
        </button>

        {transferPending && (
          <p className="text-xs font-semibold" role="status">
            Transfer pending server confirmation. Keep this page open; do not submit it again.
          </p>
        )}
        {notice && (
          <p
            className={`text-xs font-semibold ${
              notice.kind === "error" ? "text-destructive" : "text-emerald-700"
            }`}
            role={notice.kind === "error" ? "alert" : "status"}
          >
            {notice.message}
          </p>
        )}
      </div>
    </div>
  );
}
