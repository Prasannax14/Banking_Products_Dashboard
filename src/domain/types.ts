export type ProductCategory = 'savings' | 'credit_cards' | 'loans' | 'wealth';

export type HoldingStatus = 'Active' | 'Pending' | 'Available';

export type InterestType = 'fixed' | 'floating';

export type KycStatus = 'Verified' | 'Pending';

export type UserRole = 'customer' | 'staff';

export interface ProductMetric {
  label: string;
  value: string;
}

export interface ProductDetail {
  label: string;
  value: string;
}

export interface LoanEligibilityRules {
  minAge: number;
  maxAgeAtMaturity: number;
  minMonthlyIncome: number;
  minCreditScore: number;
  incomeMultiple: number;
  tenureMonths: number;
  minLoanAmount: number;
  coApplicantAssumed?: boolean;
  allowedEmployment?: string[];
}

export interface Product {
  id: string;
  name: string;
  category: ProductCategory;
  defaultStatus: 'Available';
  sortRate: number | null;
  sortLimit: number | null;
  metrics: ProductMetric[];
  details: ProductDetail[];
  interestType?: InterestType;
  requiredDocuments?: string[];
  eligibility?: LoanEligibilityRules;
  maxLoanAmount?: number;
}

export interface UserAccounts {
  availableBalance: number;
  fixedDeposits?: number;
  investments?: number;
  creditLimit?: number;
  creditUsed?: number;
}

export interface UserLoanHolding {
  outstanding: number;
  emi: number;
  remainingMonths: number;
  dueInDays: number;
}

export interface DemoUser {
  id: string;
  name: string;
  age: number;
  city: string;
  employment: 'Salaried' | 'Self-employed' | 'Student';
  monthlyIncome: number;
  creditScore: number | null;
  existingEmi: number;
  kyc: KycStatus;
  maskedPan: string;
  customerSinceYears: number;
  holdings: Record<string, 'Active' | 'Pending'>;
  accounts: UserAccounts;
  loans: Record<string, UserLoanHolding>;
  cardDueInDays?: number;
}

export type ApplicationStatus = 'Submitted' | 'Under review' | 'Approved' | 'Rejected' | 'Withdrawn';

export interface LoanApplication {
  id: string;
  userId: string;
  productId: string;
  productName: string;
  amount: number;
  tenureMonths: number;
  purpose: string;
  indicativeRate: number;
  estimatedEmi: number;
  status: ApplicationStatus;
  reason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Beneficiary {
  id: string;
  userId: string;
  name: string;
  accountNumber: string;
  ifsc: string;
  bankName: string;
}

export interface LedgerTransaction {
  id: string;
  userId: string;
  date: string;
  description: string;
  category: 'Salary' | 'EMI' | 'Card' | 'Transfer' | 'Utilities' | 'Dining' | 'Groceries' | 'Interest';
  type: 'credit' | 'debit';
  amount: number;
  balanceAfter: number;
  reference?: string;
}

export interface CardSettings {
  userId: string;
  frozen: boolean;
  internationalEnabled: boolean;
  perTransactionLimit: number;
}
