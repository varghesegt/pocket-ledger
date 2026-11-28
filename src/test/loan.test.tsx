import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import {
  calculateEducationLoan,
  EducationLoanInput,
  exportLoanScheduleCSV,
  solveTenureForEmi,
} from '@/lib/loan';
import { AppProvider } from '@/contexts/AppContext';
import LoanCalculator from '@/pages/LoanCalculator';

const baseInput: EducationLoanInput = {
  loanCurrency: 'INR',
  salaryCurrency: 'INR',
  exchangeRate: 1,
  principal: 1000000,
  annualRate: 12, // 1% per month for crystal-clear math checks
  studyMonths: 24,
  graceMonths: 6,
  studyMonthlyPayment: 0,
  capitalizeUnpaidInterest: true,
  repaymentMonths: 60,
  calcMode: 'tenure',
  targetEmi: 25000,
  extraRepaymentMonthly: 0,
  monthlySalary: 80000,
  targetSalaryPct: 30,
};

const dbMocks = vi.hoisted(() => ({
  getAllTransactions: vi.fn(),
  getAllRecurringRules: vi.fn(),
  getUserPreferences: vi.fn(),
  getBudgetSettings: vi.fn(),
  getCustomCategories: vi.fn(),
  getEducationLoanPlan: vi.fn(),
  saveEducationLoanPlan: vi.fn(),
}));

vi.mock('@/lib/db', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/db')>();
  return {
    ...actual,
    getAllTransactions: dbMocks.getAllTransactions,
    getAllRecurringRules: dbMocks.getAllRecurringRules,
    getUserPreferences: dbMocks.getUserPreferences,
    getBudgetSettings: dbMocks.getBudgetSettings,
    getCustomCategories: dbMocks.getCustomCategories,
    getEducationLoanPlan: dbMocks.getEducationLoanPlan,
    saveEducationLoanPlan: dbMocks.saveEducationLoanPlan,
  };
});

describe('education loan math', () => {
  it('capitalizes accrued simple interest when study payment is 0', () => {
    const res = calculateEducationLoan(baseInput);
    // 10,00,000 * 1% * 30 months = 3,00,000 SI
    expect(res.moratoriumMonths).toBe(30);
    expect(res.totalStudyInterestAccrued).toBeCloseTo(300000, 2);
    expect(res.unpaidStudyInterestAtGraduation).toBeCloseTo(300000, 2);
    expect(res.capitalizedPrincipal).toBeCloseTo(1300000, 2);
    expect(res.emiFeasible).toBe(true);
    expect(res.schedule[res.schedule.length - 1].totalBalance).toBeLessThan(1);
  });

  it('prevents capitalization when paying full monthly simple interest during study', () => {
    const zeroRes = calculateEducationLoan(baseInput);
    const fullSiRes = calculateEducationLoan({
      ...baseInput,
      studyMonthlyPayment: 10000, // 1% of 10,00,000
    });

    expect(fullSiRes.unpaidStudyInterestAtGraduation).toBeCloseTo(0, 2);
    expect(fullSiRes.capitalizedPrincipal).toBeCloseTo(1000000, 2);
    expect(fullSiRes.scheduledEmi).toBeLessThan(zeroRes.scheduledEmi);
    expect(fullSiRes.studyComparison.interestSavedByStudyPay).toBeGreaterThan(0);
  });

  it('reduces principal and subsequent study SI when paying above monthly SI during study', () => {
    const overpayRes = calculateEducationLoan({
      ...baseInput,
      studyMonthlyPayment: 20000, // 10k covers initial SI, 10k pays down principal immediately
    });

    expect(overpayRes.unpaidStudyInterestAtGraduation).toBeCloseTo(0, 2);
    expect(overpayRes.principalAfterStudyBeforeCap).toBeLessThan(1000000);
    expect(overpayRes.capitalizedPrincipal).toBe(overpayRes.principalAfterStudyBeforeCap);
    // Because principal drops each month, total study SI < 300,000
    expect(overpayRes.totalStudyInterestAccrued).toBeLessThan(300000);
  });

  it('solves repayment tenure dynamically from target EMI and guards too-low EMI', () => {
    const tooLow = solveTenureForEmi(1000000, 12, 9000);
    expect(tooLow.months).toBeNull();
    expect(tooLow.minRequiredEmi).toBeCloseTo(10000, 2);

    const lowRes = calculateEducationLoan({
      ...baseInput,
      studyMonths: 0,
      graceMonths: 0,
      calcMode: 'target-emi',
      targetEmi: 9000,
    });
    expect(lowRes.emiFeasible).toBe(false);

    const highRes = calculateEducationLoan({
      ...baseInput,
      studyMonths: 0,
      graceMonths: 0,
      calcMode: 'target-emi',
      targetEmi: 35000,
    });
    expect(highRes.emiFeasible).toBe(true);
    expect(highRes.effectiveRepaymentMonths).toBeLessThan(40);
  });

  it('converts cross-currency EMI into salary currency for affordability', () => {
    const res = calculateEducationLoan({
      ...baseInput,
      loanCurrency: 'USD',
      salaryCurrency: 'INR',
      exchangeRate: 85,
      principal: 40000,
      annualRate: 8,
      studyMonths: 0,
      graceMonths: 0,
      repaymentMonths: 120,
      monthlySalary: 150000,
    });

    expect(res.emiInSalaryCurrency).toBeCloseTo(res.scheduledEmi * 85, 2);
    expect(res.salarySharePct).toBeCloseTo((res.emiInSalaryCurrency / 150000) * 100, 2);
    expect(res.affordabilityStatus).toBe('comfortable');
  });

  it('exports loan schedule CSV cleanly', () => {
    const res = calculateEducationLoan({ ...baseInput, studyMonths: 6, graceMonths: 0, repaymentMonths: 12 });
    const csv = exportLoanScheduleCSV(res.schedule, 'INR');
    const lines = csv.split('\n');
    expect(lines.length).toBe(19); // header + 6 study + 12 repay
    expect(lines[1]).toContain(',study,');
    expect(lines[7]).toContain(',repayment,');
  });
});

describe('LoanCalculator UI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    dbMocks.getAllTransactions.mockResolvedValue([]);
    dbMocks.getAllRecurringRules.mockResolvedValue([]);
    dbMocks.getUserPreferences.mockResolvedValue({
      currency: 'INR',
      defaultPaymentMethod: 'upi',
      hideBalances: false,
    });
    dbMocks.getBudgetSettings.mockResolvedValue({ monthlyLimit: 0, categoryLimits: {} });
    dbMocks.getCustomCategories.mockResolvedValue([]);
    dbMocks.getEducationLoanPlan.mockResolvedValue(undefined);
    dbMocks.saveEducationLoanPlan.mockResolvedValue(undefined);
  });

  it('dynamically updates study capitalization and repayment mode on interaction', async () => {
    render(
      <AppProvider>
        <LoanCalculator />
      </AppProvider>
    );

    expect(await screen.findByText('Education Loan Planner')).toBeInTheDocument();

    // Initially unpaid SI is capitalized (non-zero)
    expect(screen.getByText(/\+₹3,56,250 unpaid SI/i)).toBeInTheDocument();

    // Click Full SI (0 Cap) preset -> unpaid SI becomes 0
    fireEvent.click(screen.getByRole('button', { name: 'Full SI (0 Cap)' }));
    await waitFor(() => {
      expect(screen.getByText('0 SI capitalized')).toBeInTheDocument();
    });

    // Switch to Set Monthly Pay -> Solve Time mode
    fireEvent.click(screen.getByRole('button', { name: /Set Monthly Pay/i }));
    expect(screen.getByLabelText('Target Monthly Repayment')).toBeInTheDocument();
  });
});
