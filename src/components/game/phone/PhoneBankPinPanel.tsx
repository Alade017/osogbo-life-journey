import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { rpc, useGameAction } from "@/lib/game";
import { BankPinField } from "@/components/game/phone/BankPinField";

/** Sets or changes the transaction PIN. Forgotten PINs are reset at a bank branch. */
export function PhoneBankPinPanel() {
  const status = useQuery({
    queryKey: ["bankPinStatus"],
    queryFn: () => rpc.bankPinStatus(),
  });
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  const isSet = status.data?.set ?? false;
  const lockedUntil = status.data?.locked_until ? new Date(status.data.locked_until) : null;
  const locked = lockedUntil !== null && lockedUntil.getTime() > Date.now();

  useEffect(() => {
    setCurrent("");
    setNext("");
    setConfirm("");
  }, [isSet]);

  const save = useGameAction(
    (args: { pin: string; currentPin?: string | null }) => rpc.setBankPin(args),
    {
      onSuccess: () => {
        setNotice(isSet ? "Transaction PIN changed." : "Transaction PIN set.");
        setCurrent("");
        setNext("");
        setConfirm("");
        void status.refetch();
      },
      onError: (err) => setNotice(err.message),
    },
  );

  const submit = () => {
    setNotice(null);
    if (!/^[0-9]{4}$/.test(next)) return setNotice("Enter a 4-digit PIN");
    if (next !== confirm) return setNotice("The new PIN and its confirmation do not match");
    if (isSet && !/^[0-9]{4}$/.test(current)) return setNotice("Enter your current PIN");
    save.mutate({ pin: next, currentPin: isSet ? current : null });
  };

  return (
    <div className="space-y-4 p-3">
      <div className="phone-card p-3 space-y-3">
        <div>
          <h4 className="font-bold text-sm">Transaction PIN</h4>
          <p className="text-xs text-muted-foreground">
            {isSet
              ? "Your PIN is needed for transfers and withdrawals."
              : "Set a 4-digit PIN before you transfer or withdraw money."}
          </p>
        </div>

        {locked && lockedUntil && (
          <p className="text-xs font-semibold text-destructive" role="status">
            Locked after wrong tries. Try again after{" "}
            {lockedUntil.toLocaleTimeString("en-NG", { hour: "2-digit", minute: "2-digit" })}.
          </p>
        )}

        {isSet && (
          <BankPinField
            id="pin-current"
            label="Current PIN"
            value={current}
            onChange={setCurrent}
          />
        )}
        <BankPinField id="pin-new" label="New PIN" value={next} onChange={setNext} />
        <BankPinField
          id="pin-confirm"
          label="Confirm new PIN"
          value={confirm}
          onChange={setConfirm}
        />

        {notice && (
          <p className="text-xs font-semibold text-destructive" role="alert">
            {notice}
          </p>
        )}

        <button
          type="button"
          disabled={save.isPending || locked}
          onClick={submit}
          className="w-full py-2.5 rounded-xl font-bold text-sm bg-primary text-primary-foreground disabled:opacity-40"
        >
          {save.isPending ? "Saving..." : isSet ? "Change PIN" : "Set PIN"}
        </button>
      </div>

      <p className="text-xs text-muted-foreground px-1">
        Forgot your PIN? Visit a bank branch to reset it, then set a new one here.
      </p>
    </div>
  );
}
