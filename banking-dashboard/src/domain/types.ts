/**
 * Core domain types for Prasanna Banking Products Dashboard.
 * Strictly typed with zero `any`.
 */

export interface Metric {
  label: string;
  value: string;
}

export interface EligibilityRules {
  minAge: number;
  maxAgeAtMaturity: number;
  minMonthlyIncome: number;
  minCreditScore: number;
  incomeMultiple: number;
  tenureMonths: number;
  minLoanAmount: number;
  allowedEmployment?: string[] | null;
  coApplicantAssumed?: boolean;
}

export interface Product {
  id: string;
  name: string;
  category: "savings" | "credit-card" | "loan" | "wealth" | string;
  status: "Available" | "Pending" | "Active" | string;
  interestType?: "fixed" | "floating" | string;
  sortRate?: number | null;
  sortLimit?: number | null;
  metrics: Metric[];
  activeMetrics?: Metric[];
  outstandingAmount?: number;
  originalAmount?: number;
  details: Metric[];
  eligibility?: EligibilityRules;
  ctaLabel: string;
  audience?: string[];
  requiredDocuments?: string[];
}

export interface Category {
  id: string;
  label: string;
}

export interface InterestType {
  id: "fixed" | "floating" | string;
  label: string;
  description: string;
}

export type LoanHoldingStatus = "Active" | "Pending" | "Closed" | string;

export type LoanHolding = Record<string, LoanHoldingStatus>;

export interface Account {
  availableBalance?: number;
  fixedDeposits?: number;
  investments?: number;
  creditLimit?: number;
  creditUsed?: number;
}

export interface User {
  id: string;
  name: string;
  age: number;
  city: string;
  employment: "Salaried" | "Self-employed" | "Student" | string;
  monthlyIncome: number;
  creditScore: number | null;
  existingEmi: number;
  kyc: "Verified" | "Pending" | string;
  maskedPan: string;
  customerSinceYears: number;
  holdings?: LoanHolding;
  accounts?: Account;
}

export interface Check {
  id?: string;
  label: string;
  pass: boolean;
  detail: string;
  fix?: string;
}

export interface EligibilityResult {
  result: "eligible" | "not_eligible" | "already_holds";
  maxAmount?: number;
  indicativeRate?: number;
  estimatedEmi?: number;
  tenureMonths?: number;
  checks: Check[];
  reason?: string;
}

export interface ProductsResponse {
  bank: { name: string; shortName: string };
  categories: Category[];
  interestTypes: InterestType[];
  products: Product[];
}

export interface ProductRecommendation {
  productId: string;
  reason: string;
}

export type ApplicationStatus = "Submitted" | "Under review" | "Approved" | "Rejected";

export type DueSeverity = "overdue" | "urgent" | "soon" | "upcoming";
export type DueType = "loan_emi" | "credit_card" | "utility";

export interface DueItem {
  id: string;
  productId: string;
  productName: string;
  category: string;
  amount: number;
  dueDate: string;
  formattedDueDate: string;
  daysUntilDue: number;
  severity: DueSeverity;
  type: DueType;
  minimumDue?: number;
}

export interface LoanApplication {
  id: string;
  idempotencyKey: string;
  userId: string;
  productId: string;
  productName: string;
  amount: number;
  tenureMonths: number;
  purpose?: string;
  employerName?: string;
  indicativeRate: number;
  estimatedEmi: number;
  status: ApplicationStatus;
  step: number;
  submittedAt: string;
  updatedAt: string;
  uploadedDocuments?: string[];
  rejectionReason?: string;
  sanctionedAccountNumber?: string;
}

export type TransactionCategory =
  | "Food"
  | "Groceries"
  | "Transport"
  | "Bills"
  | "Shopping"
  | "Health"
  | "Travel"
  | "Salary"
  | "EMI"
  | "Transfer";

export type TransactionType = "credit" | "debit";

export interface Transaction {
  id: string;
  userId: string;
  date: string;
  description: string;
  category: TransactionCategory | string;
  amount: number;
  type: TransactionType;
  balanceAfter: number;
}

export interface CategorySpend {
  category: string;
  amount: number;
  percentage: number;
  color: string;
}

export interface MonthlySpendComparison {
  thisMonthTotal: number;
  lastMonthTotal: number;
  difference: number;
  pctChange: number;
  direction: "increased" | "decreased" | "flat";
}

export interface MonthlyIncomeSpend {
  month: string;
  monthLabel: string;
  income: number;
  spend: number;
}

export interface SpendingInsights {
  comparison: MonthlySpendComparison;
  categorySpends: CategorySpend[];
  sixMonthHistory: MonthlyIncomeSpend[];
  totalSpendPeriod: number;
}

export interface NetWorthSummary {
  savings: number;
  deposits: number;
  investments: number;
  totalAssets: number;
  loansOutstanding: number;
  creditUsed: number;
  totalLiabilities: number;
  netWorth: number;
}

export interface ScoreSimulationResult {
  baselineScore: number | null;
  projectedScore: number | null;
  scoreDelta: number;
  currentBand: string;
  projectedBand: string;
  currentUtilisationPct: number;
  projectedUtilisationPct: number;
  newlyEligibleLoanIds: string[];
  isNewToCredit: boolean;
  notes: string[];
}

export interface Beneficiary {
  id: string;
  userId: string;
  name: string;
  accountNumber: string;
  ifsc: string;
  bankName: string;
}

export interface FundTransfer {
  id: string;
  idempotencyKey: string;
  userId: string;
  beneficiaryName: string;
  accountNumber: string;
  ifsc: string;
  amount: number;
  remark?: string;
  referenceNumber: string;
  createdAt: string;
}

export interface CardSettings {
  userId: string;
  isFrozen: boolean;
  internationalAllowed: boolean;
  transactionLimit: number;
}

/* =========================================================================
   Runtime Type Guards (Unknown narrowing, zero `any`)
   ========================================================================= */

function isObject(val: unknown): val is Record<string, unknown> {
  return typeof val === "object" && val !== null && !Array.isArray(val);
}

export function isMetric(val: unknown): val is Metric {
  if (!isObject(val)) return false;
  return typeof val["label"] === "string" && typeof val["value"] === "string";
}

export function isMetricArray(val: unknown): val is Metric[] {
  return Array.isArray(val) && val.every(isMetric);
}

export function isProduct(val: unknown): val is Product {
  if (!isObject(val)) return false;
  return (
    typeof val["id"] === "string" &&
    typeof val["name"] === "string" &&
    typeof val["category"] === "string" &&
    typeof val["status"] === "string" &&
    typeof val["ctaLabel"] === "string" &&
    Array.isArray(val["metrics"]) &&
    val["metrics"].every(isMetric) &&
    Array.isArray(val["details"]) &&
    val["details"].every(isMetric)
  );
}

export function isCategory(val: unknown): val is Category {
  if (!isObject(val)) return false;
  return typeof val["id"] === "string" && typeof val["label"] === "string";
}

export function isInterestType(val: unknown): val is InterestType {
  if (!isObject(val)) return false;
  return (
    typeof val["id"] === "string" &&
    typeof val["label"] === "string" &&
    typeof val["description"] === "string"
  );
}

export function isProductsResponse(val: unknown): val is ProductsResponse {
  if (!isObject(val)) return false;
  const bank = val["bank"];
  if (
    !isObject(bank) ||
    typeof bank["name"] !== "string" ||
    typeof bank["shortName"] !== "string"
  ) {
    return false;
  }
  const categories = val["categories"];
  if (!Array.isArray(categories) || !categories.every(isCategory)) {
    return false;
  }
  const interestTypes = val["interestTypes"];
  if (!Array.isArray(interestTypes) || !interestTypes.every(isInterestType)) {
    return false;
  }
  const products = val["products"];
  if (!Array.isArray(products) || !products.every(isProduct)) {
    return false;
  }
  return true;
}

export function isUser(val: unknown): val is User {
  if (!isObject(val)) return false;
  return (
    typeof val["id"] === "string" &&
    typeof val["name"] === "string" &&
    typeof val["age"] === "number" &&
    typeof val["city"] === "string" &&
    typeof val["employment"] === "string" &&
    typeof val["monthlyIncome"] === "number" &&
    (val["creditScore"] === null || typeof val["creditScore"] === "number") &&
    typeof val["existingEmi"] === "number" &&
    typeof val["kyc"] === "string" &&
    typeof val["maskedPan"] === "string" &&
    typeof val["customerSinceYears"] === "number"
  );
}

export function isUserArray(val: unknown): val is User[] {
  return Array.isArray(val) && val.every(isUser);
}

export function isLoanApplication(val: unknown): val is LoanApplication {
  if (!isObject(val)) return false;
  return (
    typeof val["id"] === "string" &&
    typeof val["idempotencyKey"] === "string" &&
    typeof val["userId"] === "string" &&
    typeof val["productId"] === "string" &&
    typeof val["amount"] === "number" &&
    typeof val["tenureMonths"] === "number" &&
    typeof val["indicativeRate"] === "number" &&
    typeof val["estimatedEmi"] === "number" &&
    typeof val["status"] === "string" &&
    typeof val["step"] === "number" &&
    typeof val["submittedAt"] === "string" &&
    typeof val["updatedAt"] === "string"
  );
}

export function isLoanApplicationArray(val: unknown): val is LoanApplication[] {
  return Array.isArray(val) && val.every(isLoanApplication);
}

export function isTransaction(val: unknown): val is Transaction {
  if (!isObject(val)) return false;
  return (
    typeof val["id"] === "string" &&
    typeof val["userId"] === "string" &&
    typeof val["date"] === "string" &&
    typeof val["description"] === "string" &&
    typeof val["category"] === "string" &&
    typeof val["amount"] === "number" &&
    (val["type"] === "credit" || val["type"] === "debit") &&
    typeof val["balanceAfter"] === "number"
  );
}

export function isTransactionArray(val: unknown): val is Transaction[] {
  return Array.isArray(val) && val.every(isTransaction);
}
