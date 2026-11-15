export const DAILY_TRANSFER_LIMIT = 100000; // Rs 1,00,000 per 24h
export const DEMO_OTP = "123456";

// Standard RBI IFSC regex: 4 letters, '0', 6 alphanumeric
export const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;

// Standard Indian bank account number: 9 to 18 digits
export const ACCOUNT_NUMBER_REGEX = /^\d{9,18}$/;

/**
 * Validates IFSC format.
 */
export function isIfscValid(ifsc: string): boolean {
  if (!ifsc) return false;
  return IFSC_REGEX.test(ifsc.trim().toUpperCase());
}

/**
 * Validates bank account number format.
 */
export function isAccountNumberValid(accountNumber: string): boolean {
  if (!accountNumber) return false;
  return ACCOUNT_NUMBER_REGEX.test(accountNumber.trim());
}

export interface BeneficiaryValidationResult {
  isValid: boolean;
  errors: {
    name?: string;
    accountNumber?: string;
    ifsc?: string;
  };
}

/**
 * Pure beneficiary form validation.
 */
export function validateBeneficiary(
  name: string,
  accountNumber: string,
  ifsc: string
): BeneficiaryValidationResult {
  const errors: BeneficiaryValidationResult["errors"] = {};

  const cleanName = name ? name.trim() : "";
  if (!cleanName || cleanName.length < 2) {
    errors.name = "Beneficiary name must be at least 2 characters";
  }

  const cleanAcc = accountNumber ? accountNumber.trim() : "";
  if (!cleanAcc) {
    errors.accountNumber = "Account number is required";
  } else if (!isAccountNumberValid(cleanAcc)) {
    errors.accountNumber = "Account number must be between 9 and 18 digits";
  }

  const cleanIfsc = ifsc ? ifsc.trim().toUpperCase() : "";
  if (!cleanIfsc) {
    errors.ifsc = "IFSC code is required";
  } else if (!isIfscValid(cleanIfsc)) {
    errors.ifsc =
      "Invalid IFSC format. Must be 4 letters, '0', followed by 6 alphanumeric characters (e.g. PRAS0001234)";
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

export interface AmountValidationResult {
  isValid: boolean;
  error?: string;
}

/**
 * Pure transfer amount validation.
 */
export function validateTransferAmount(
  amount: number,
  availableBalance: number,
  remainingDailyLimit: number = DAILY_TRANSFER_LIMIT
): AmountValidationResult {
  if (isNaN(amount) || amount <= 0) {
    return {
      isValid: false,
      error: "Transfer amount must be at least ₹1",
    };
  }

  if (amount > availableBalance) {
    return {
      isValid: false,
      error: `Insufficient available balance (₹${availableBalance.toLocaleString("en-IN")})`,
    };
  }

  if (amount > remainingDailyLimit) {
    return {
      isValid: false,
      error: `Exceeds remaining daily transfer limit of ₹${remainingDailyLimit.toLocaleString("en-IN")}`,
    };
  }

  return { isValid: true };
}

/**
 * Calculates remaining daily transfer capacity within rolling 24-hour window.
 */
export function calculateRemainingDailyLimit(
  pastTransfers: Array<{ amount: number; createdAt: string }>,
  currentDateIso: string = new Date().toISOString()
): number {
  const nowMs = new Date(currentDateIso).getTime();
  const oneDayMs = 24 * 60 * 60 * 1000;

  const transfersInWindow = pastTransfers.filter((t) => {
    const tMs = new Date(t.createdAt).getTime();
    return nowMs - tMs >= 0 && nowMs - tMs <= oneDayMs;
  });

  const totalSpent = transfersInWindow.reduce((sum, t) => sum + t.amount, 0);
  return Math.max(0, DAILY_TRANSFER_LIMIT - totalSpent);
}

/**
 * Generate a unique reference number for the receipt.
 */
export function generateReferenceNumber(): string {
  const now = new Date();
  const datePart = now.toISOString().slice(0, 10).replace(/-/g, "");
  const randomPart = Math.floor(100000 + Math.random() * 900000);
  return `TRF-${datePart}-${randomPart}`;
}
