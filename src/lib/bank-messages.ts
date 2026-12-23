/** Plain-language bank feedback. Shared by the bank app, the wallet and the bank scene. */

const naira = (amount: number) => `₦${Math.round(amount).toLocaleString("en-NG")}`;

export function transferSentMessage(args: { amount: number; toName: string; fee?: number }) {
  const fee =
    args.fee && args.fee > 0 ? ` Your bank charged a ${naira(args.fee)} transfer fee.` : "";
  return `${naira(args.amount)} has been debited from your bank account and sent to ${args.toName}.${fee} Your bank has confirmed the transfer.`;
}

export const transferAlreadySentMessage =
  "You already sent this transfer, so nothing was debited again.";

export function depositDoneMessage(amount: number) {
  return `${naira(amount)} has moved from your cash into your bank account. Your bank has confirmed the deposit.`;
}

export function withdrawDoneMessage(amount: number) {
  return `${naira(amount)} has been debited from your bank account and added to your cash. Your bank has confirmed the withdrawal.`;
}

export const transferUnsureMessage =
  "We couldn't confirm this transfer. Check your transaction history before trying again, so you don't send it twice.";

export const refreshFailedMessage =
  "We couldn't refresh your account. Check your connection and try again.";

/** Reads the amount from a bank function result, which returns it as JSON. */
export function amountFromResult(result: unknown, fallback: number): number {
  const amount = (result as { amount?: unknown } | null)?.amount;
  return typeof amount === "number" ? amount : fallback;
}
