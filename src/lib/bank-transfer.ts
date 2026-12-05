// Mirrors public._bank_transfer_fee in the bank transfer migration: 2% of the amount, for transfers above ₦50,000.
export const BANK_TRANSFER_FEE_THRESHOLD = 50_000;
export const BANK_TRANSFER_FEE_PERCENT = 2;

export function bankTransferFee(amount: number) {
  if (!Number.isSafeInteger(amount) || amount <= BANK_TRANSFER_FEE_THRESHOLD) return 0;
  return Math.floor((amount * BANK_TRANSFER_FEE_PERCENT) / 100);
}

export function isBankAccountNumber(value: string) {
  return /^\d{10}$/.test(value);
}
