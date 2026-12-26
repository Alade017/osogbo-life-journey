/** 4-digit transaction PIN input. Only digits are kept. */
export function BankPinField({
  value,
  onChange,
  label = "Transaction PIN",
  id = "bank-pin",
}: {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  id?: string;
}) {
  return (
    <div>
      <label htmlFor={id} className="text-xs font-bold block mb-1">
        {label}
      </label>
      <input
        id={id}
        type="password"
        inputMode="numeric"
        autoComplete="off"
        maxLength={4}
        value={value}
        onChange={(event) => onChange(event.target.value.replace(/\D/g, "").slice(0, 4))}
        className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm tracking-[0.5em]"
        placeholder="••••"
      />
    </div>
  );
}
