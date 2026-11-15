import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import StaffView from "./StaffView.js";
import type { User, Product } from "../domain/types.js";

const mockCustomers: User[] = [
  {
    id: "gowtham-raj",
    name: "Gowtham Raj",
    age: 29,
    city: "Chennai",
    employment: "Salaried",
    monthlyIncome: 85000,
    creditScore: 785,
    existingEmi: 12000,
    kyc: "Verified",
    maskedPan: "ABCDE1234F",
    customerSinceYears: 4,
    accounts: { availableBalance: 75000, fixedDeposits: 100000 },
  },
  {
    id: "divya-mohan",
    name: "Divya Mohan",
    age: 34,
    city: "Bengaluru",
    employment: "Salaried",
    monthlyIncome: 140000,
    creditScore: 810,
    existingEmi: 28000,
    kyc: "Verified",
    maskedPan: "FGHIJ5678K",
    customerSinceYears: 6,
    accounts: { availableBalance: 150000, fixedDeposits: 300000 },
  },
  {
    id: "suresh-kumar",
    name: "Suresh Kumar",
    age: 42,
    city: "Coimbatore",
    employment: "Self-employed",
    monthlyIncome: 65000,
    creditScore: 720,
    existingEmi: 15000,
    kyc: "Verified",
    maskedPan: "KLMNO9012P",
    customerSinceYears: 5,
    accounts: { availableBalance: 45000, fixedDeposits: 50000 },
  },
  {
    id: "kavya-ramesh",
    name: "Kavya Ramesh",
    age: 21,
    city: "Madurai",
    employment: "Student",
    monthlyIncome: 12000,
    creditScore: null,
    existingEmi: 0,
    kyc: "Verified",
    maskedPan: "PQRST3456U",
    customerSinceYears: 1,
    accounts: { availableBalance: 15000, fixedDeposits: 0 },
  },
  {
    id: "karthik-nair",
    name: "Karthik Nair",
    age: 31,
    city: "Kochi",
    employment: "Salaried",
    monthlyIncome: 45000,
    creditScore: 640,
    existingEmi: 18000,
    kyc: "Verified",
    maskedPan: "UVWXY7890Z",
    customerSinceYears: 3,
    accounts: { availableBalance: 25000, fixedDeposits: 0 },
  },
  {
    id: "lakshmi-sundaram",
    name: "Lakshmi Sundaram",
    age: 48,
    city: "Trichy",
    employment: "Salaried",
    monthlyIncome: 195000,
    creditScore: 840,
    existingEmi: 0,
    kyc: "Verified",
    maskedPan: "ZABCD1234E",
    customerSinceYears: 8,
    accounts: { availableBalance: 250000, fixedDeposits: 500000 },
  },
  {
    id: "imran-khan",
    name: "Imran Khan",
    age: 26,
    city: "Hyderabad",
    employment: "Self-employed",
    monthlyIncome: 52000,
    creditScore: 680,
    existingEmi: 0,
    kyc: "Pending",
    maskedPan: "BCDEF5678G",
    customerSinceYears: 1,
    accounts: { availableBalance: 35000, fixedDeposits: 0 },
  },
];

const mockLoans: Product[] = [
  {
    id: "ln-001",
    name: "Personal Loan",
    category: "loan",
    status: "Available",
    interestType: "fixed",
    metrics: [{ label: "Interest Rate", value: "10.5%" }],
    details: [],
    ctaLabel: "Apply Now",
    eligibility: {
      minAge: 21,
      maxAgeAtMaturity: 60,
      minMonthlyIncome: 25000,
      minCreditScore: 700,
      incomeMultiple: 15,
      tenureMonths: 60,
      minLoanAmount: 50000,
      allowedEmployment: ["Salaried", "Self-employed"],
    },
  },
  {
    id: "ln-005",
    name: "Education Loan",
    category: "loan",
    status: "Available",
    interestType: "floating",
    metrics: [{ label: "Interest Rate", value: "8.5%" }],
    details: [],
    ctaLabel: "Apply Now",
    audience: ["Student"],
    eligibility: {
      minAge: 18,
      maxAgeAtMaturity: 35,
      minMonthlyIncome: 10000,
      minCreditScore: 0,
      incomeMultiple: 30,
      tenureMonths: 120,
      minLoanAmount: 100000,
      allowedEmployment: ["Student", "Salaried"],
      coApplicantAssumed: true,
    },
  },
];

describe("StaffView Component", () => {
  it("renders all 7 customer profiles in the overview table", () => {
    render(
      <StaffView
        customers={mockCustomers}
        loans={mockLoans}
        onSelectCustomer={vi.fn()}
      />
    );

    expect(screen.getByText("Gowtham Raj")).toBeInTheDocument();
    expect(screen.getByText("Divya Mohan")).toBeInTheDocument();
    expect(screen.getByText("Suresh Kumar")).toBeInTheDocument();
    expect(screen.getByText("Kavya Ramesh")).toBeInTheDocument();
    expect(screen.getByText("Karthik Nair")).toBeInTheDocument();
    expect(screen.getByText("Lakshmi Sundaram")).toBeInTheDocument();
    expect(screen.getByText("Imran Khan")).toBeInTheDocument();
  });

  it("calculates loan eligibility flags correctly for different profiles", () => {
    render(
      <StaffView
        customers={mockCustomers}
        loans={mockLoans}
        onSelectCustomer={vi.fn()}
      />
    );

    // Kavya (Student, age 21) is eligible for Education Loan (ln-005)
    const kavyaRow = screen.getByText("Kavya Ramesh").closest("tr");
    expect(kavyaRow).toBeInTheDocument();
    expect(kavyaRow?.querySelector('[aria-label="Eligible for Education Loan"]')).toBeInTheDocument();

    // Kavya is NOT eligible for Personal Loan (ln-001) because income is 12000 < 25000 and credit score null
    expect(kavyaRow?.querySelector('[aria-label="Not eligible for Personal Loan"]')).toBeInTheDocument();

    // Imran Khan (Pending KYC) is NOT eligible for Personal Loan
    const imranRow = screen.getByText("Imran Khan").closest("tr");
    expect(imranRow?.querySelector('[aria-label="Not eligible for Personal Loan"]')).toBeInTheDocument();

    // Gowtham Raj (Verified KYC, 785 credit score, 85k income) is eligible for Personal Loan
    const gowthamRow = screen.getByText("Gowtham Raj").closest("tr");
    expect(gowthamRow?.querySelector('[aria-label="Eligible for Personal Loan"]')).toBeInTheDocument();
  });

  it("calls onSelectCustomer when 'View as Customer' button is clicked", () => {
    const onSelectCustomer = vi.fn();
    render(
      <StaffView
        customers={mockCustomers}
        loans={mockLoans}
        onSelectCustomer={onSelectCustomer}
      />
    );

    const viewGowthamBtn = screen.getByRole("button", { name: "View as Gowtham Raj" });
    fireEvent.click(viewGowthamBtn);

    expect(onSelectCustomer).toHaveBeenCalledWith(mockCustomers[0]);
  });

  it("opens the underwriting notes drawer when 'Notes' is clicked", () => {
    render(
      <StaffView
        customers={mockCustomers}
        loans={mockLoans}
        onSelectCustomer={vi.fn()}
      />
    );

    const notesBtn = screen.getByRole("button", {
      name: "Open underwriting notes for Imran Khan",
    });
    fireEvent.click(notesBtn);

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("CREDIT UNDERWRITING DOSSIER")).toBeInTheDocument();
    expect(
      screen.getByText(/KYC documentation pending verification/)
    ).toBeInTheDocument();
  });
});

