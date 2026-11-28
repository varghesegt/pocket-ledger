import { CurrencyCode, formatCurrency } from '@/lib/format';

export type RepaymentCalcMode = 'tenure' | 'target-emi';

export interface EducationLoanInput {
  loanCurrency: CurrencyCode;
  salaryCurrency: CurrencyCode;
  exchangeRate: number; // 1 unit of loanCurrency in salaryCurrency
  principal: number;
  annualRate: number; // % p.a.
  studyMonths: number;
  graceMonths: number;
  studyMonthlyPayment: number; // in loanCurrency
  capitalizeUnpaidInterest: boolean;
  repaymentMonths: number;
  calcMode: RepaymentCalcMode;
  targetEmi: number; // used when calcMode === 'target-emi' (in loanCurrency)
  extraRepaymentMonthly: number; // optional extra monthly prepayment during repayment (in loanCurrency)
  monthlySalary: number; // in salaryCurrency
  targetSalaryPct: number; // desired % of salary if user adjusts salary allocation
}

export interface LoanScheduleRow {
  monthIndex: number;
  yearIndex: number;
  phase: 'study' | 'repayment';
  openingPrincipal: number;
  openingUnpaidSI: number;
  interestAccrued: number;
  payment: number;
  paidTowardSI: number;
  paidTowardPrincipal: number;
  closingPrincipal: number;
  closingUnpaidSI: number;
  totalBalance: number;
  cumulativePaid: number;
  cumulativeInterest: number;
}

export interface LoanYearRow {
  yearIndex: number;
  phase: 'study' | 'repayment' | 'mixed';
  totalPaid: number;
  interestAccrued: number;
  principalReduced: number;
  endingBalance: number;
}

export interface StudyComparison {
  zeroPayCapitalizedPrincipal: number;
  zeroPayEmi: number;
  zeroPayTotalInterest: number;
  zeroPayTotalPayable: number;
  interestSavedByStudyPay: number;
  emiDifference: number;
  principalDifference: number;
}

export interface EducationLoanResult {
  moratoriumMonths: number;
  totalStudyInterestAccrued: number;
  totalPaidDuringStudy: number;
  unpaidStudyInterestAtGraduation: number;
  principalAfterStudyBeforeCap: number;
  capitalizedPrincipal: number;
  monthlySimpleInterestInitial: number;
  effectiveRepaymentMonths: number;
  scheduledEmi: number;
  actualMonthlyOutflow: number;
  minimumViableEmi: number;
  emiFeasible: boolean;
  repaymentInterestTotal: number;
  totalInterestAllPhases: number;
  totalPayable: number;
  monthsSavedByExtraPay: number;
  interestSavedByExtraPay: number;
  emiInSalaryCurrency: number;
  actualOutflowInSalaryCurrency: number;
  salarySharePct: number;
  postEmiSalaryRemaining: number;
  affordabilityStatus: 'comfortable' | 'moderate' | 'stretched' | 'unaffordable' | 'no-salary';
  studyComparison: StudyComparison;
  schedule: LoanScheduleRow[];
  yearlySchedule: LoanYearRow[];
}

export interface CurrencySliderPreset {
  defaultPrincipal: number;
  maxPrincipal: number;
  principalStep: number;
  defaultSalary: number;
  maxSalary: number;
  salaryStep: number;
}

export function getCurrencyLoanPreset(currency: CurrencyCode): CurrencySliderPreset {
  switch (currency) {
    case 'INR':
      return {
        defaultPrincipal: 1500000,
        maxPrincipal: 15000000,
        principalStep: 25000,
        defaultSalary: 80000,
        maxSalary: 500000,
        salaryStep: 2000,
      };
    case 'JPY':
      return {
        defaultPrincipal: 3000000,
        maxPrincipal: 30000000,
        principalStep: 50000,
        defaultSalary: 400000,
        maxSalary: 2000000,
        salaryStep: 10000,
      };
    case 'AED':
      return {
        defaultPrincipal: 120000,
        maxPrincipal: 1000000,
        principalStep: 2500,
        defaultSalary: 15000,
        maxSalary: 80000,
        salaryStep: 500,
      };
    case 'SGD':
      return {
        defaultPrincipal: 45000,
        maxPrincipal: 350000,
        principalStep: 1000,
        defaultSalary: 5000,
        maxSalary: 30000,
        salaryStep: 100,
      };
    default:
      return {
        defaultPrincipal: 35000,
        maxPrincipal: 300000,
        principalStep: 1000,
        defaultSalary: 5000,
        maxSalary: 25000,
        salaryStep: 100,
      };
  }
}

export function calculateStandardEmi(principal: number, monthlyRate: number, months: number): number {
  if (principal <= 0 || months <= 0) return 0;
  if (monthlyRate <= 0) return principal / months;
  const factor = Math.pow(1 + monthlyRate, months);
  return (principal * monthlyRate * factor) / (factor - 1);
}

export function solveTenureForEmi(
  principal: number,
  annualRate: number,
  targetEmi: number
): { months: number | null; minRequiredEmi: number } {
  if (principal <= 0) return { months: 0, minRequiredEmi: 0 };
  const r = Math.max(0, annualRate) / 1200;
  const minRequiredEmi = principal * r;

  if (targetEmi <= 0 || (r > 0 && targetEmi <= minRequiredEmi + 1e-6)) {
    return { months: null, minRequiredEmi };
  }

  if (r === 0) {
    return { months: Math.ceil(principal / targetEmi), minRequiredEmi: 0 };
  }

  const rawMonths = -Math.log(1 - (principal * r) / targetEmi) / Math.log(1 + r);
  return {
    months: Math.max(1, Math.min(600, Math.ceil(rawMonths))),
    minRequiredEmi,
  };
}

function simulateMoratorium(
  principal: number,
  monthlyRate: number,
  moratoriumMonths: number,
  studyMonthlyPayment: number,
  capitalizeUnpaidInterest: boolean
) {
  let currPrincipal = Math.max(0, principal);
  let unpaidSI = 0;
  let totalInterestAccrued = 0;
  let totalPaid = 0;
  const rows: LoanScheduleRow[] = [];

  for (let m = 1; m <= moratoriumMonths; m++) {
    const openingPrincipal = currPrincipal;
    const openingUnpaidSI = unpaidSI;
    const interestAccrued = openingPrincipal * monthlyRate;
    totalInterestAccrued += interestAccrued;
    unpaidSI += interestAccrued;

    const maxNeeded = currPrincipal + unpaidSI;
    const payment = Math.min(Math.max(0, studyMonthlyPayment), maxNeeded);
    totalPaid += payment;

    const paidTowardSI = Math.min(payment, unpaidSI);
    unpaidSI -= paidTowardSI;

    const remainingPay = payment - paidTowardSI;
    const paidTowardPrincipal = Math.min(remainingPay, currPrincipal);
    currPrincipal = Math.max(0, currPrincipal - paidTowardPrincipal);

    rows.push({
      monthIndex: m,
      yearIndex: Math.ceil(m / 12),
      phase: 'study',
      openingPrincipal,
      openingUnpaidSI,
      interestAccrued,
      payment,
      paidTowardSI,
      paidTowardPrincipal,
      closingPrincipal: currPrincipal,
      closingUnpaidSI: unpaidSI,
      totalBalance: currPrincipal + unpaidSI,
      cumulativePaid: totalPaid,
      cumulativeInterest: totalInterestAccrued,
    });
  }

  const principalAfterStudyBeforeCap = currPrincipal < 0.01 ? 0 : currPrincipal;
  const unpaidAtGraduation = unpaidSI < 0.01 ? 0 : unpaidSI;
  const capitalizedPrincipal = capitalizeUnpaidInterest
    ? principalAfterStudyBeforeCap + unpaidAtGraduation
    : principalAfterStudyBeforeCap;

  return {
    rows,
    totalInterestAccrued,
    totalPaid,
    principalAfterStudyBeforeCap,
    unpaidAtGraduation,
    capitalizedPrincipal,
  };
}

function simulateRepayment(
  startingPrincipal: number,
  startingNonCapSI: number,
  monthlyRate: number,
  monthlyPayment: number,
  maxMonths: number,
  monthOffset: number,
  priorPaid: number,
  priorInterest: number
) {
  let balance = Math.max(0, startingPrincipal);
  let nonCapSI = Math.max(0, startingNonCapSI);
  let cumulativePaid = priorPaid;
  let cumulativeInterest = priorInterest;
  let repaymentInterestTotal = 0;
  const rows: LoanScheduleRow[] = [];

  for (let i = 1; i <= maxMonths && (balance > 0.01 || nonCapSI > 0.01); i++) {
    const openingPrincipal = balance;
    const openingUnpaidSI = nonCapSI;
    const interestAccrued = openingPrincipal * monthlyRate;
    repaymentInterestTotal += interestAccrued;
    cumulativeInterest += interestAccrued;

    let totalInterestPool = nonCapSI + interestAccrued;
    const maxPayoff = openingPrincipal + totalInterestPool;
    const payment = Math.min(monthlyPayment, maxPayoff);
    cumulativePaid += payment;

    const paidTowardSI = Math.min(payment, totalInterestPool);
    totalInterestPool -= paidTowardSI;

    // Split remaining unpaid interest if any remains (e.g. nonCapSI)
    nonCapSI = totalInterestPool;

    const paidTowardPrincipal = Math.min(payment - paidTowardSI, balance);
    balance = Math.max(0, balance - paidTowardPrincipal);

    const monthIndex = monthOffset + i;
    rows.push({
      monthIndex,
      yearIndex: Math.ceil(monthIndex / 12),
      phase: 'repayment',
      openingPrincipal,
      openingUnpaidSI,
      interestAccrued,
      payment,
      paidTowardSI,
      paidTowardPrincipal,
      closingPrincipal: balance,
      closingUnpaidSI: nonCapSI,
      totalBalance: balance + nonCapSI,
      cumulativePaid,
      cumulativeInterest,
    });
  }

  return {
    rows,
    repaymentInterestTotal,
    totalPaidDuringRepayment: cumulativePaid - priorPaid,
    actualMonths: rows.length,
    cleared: balance <= 0.01 && nonCapSI <= 0.01,
  };
}

export function calculateEducationLoan(input: EducationLoanInput): EducationLoanResult {
  const principal = Math.max(0, input.principal);
  const annualRate = Math.max(0, input.annualRate);
  const monthlyRate = annualRate / 1200;
  const moratoriumMonths = Math.max(0, Math.round(input.studyMonths + input.graceMonths));
  const fx = input.exchangeRate > 0 ? input.exchangeRate : 1;

  // 1. Moratorium (Study + Grace) simulation
  const studySim = simulateMoratorium(
    principal,
    monthlyRate,
    moratoriumMonths,
    Math.max(0, input.studyMonthlyPayment),
    input.capitalizeUnpaidInterest
  );

  const nonCapSI = input.capitalizeUnpaidInterest ? 0 : studySim.unpaidAtGraduation;
  const effectivePrincipalForEmi = studySim.capitalizedPrincipal + nonCapSI;
  const minimumViableEmi = effectivePrincipalForEmi * monthlyRate;

  // 2. Determine scheduled EMI & effective repayment tenure
  let effectiveRepaymentMonths = Math.max(1, Math.round(input.repaymentMonths));
  let scheduledEmi = 0;
  let emiFeasible = true;

  if (effectivePrincipalForEmi <= 0) {
    effectiveRepaymentMonths = 0;
    scheduledEmi = 0;
  } else if (input.calcMode === 'target-emi') {
    const solved = solveTenureForEmi(effectivePrincipalForEmi, annualRate, input.targetEmi);
    scheduledEmi = Math.max(0, input.targetEmi);
    if (solved.months === null) {
      emiFeasible = false;
      effectiveRepaymentMonths = 360;
    } else {
      effectiveRepaymentMonths = solved.months;
    }
  } else {
    scheduledEmi = calculateStandardEmi(effectivePrincipalForEmi, monthlyRate, effectiveRepaymentMonths);
  }

  const extraMonthly = Math.max(0, input.extraRepaymentMonthly);
  const actualMonthlyOutflow = effectivePrincipalForEmi > 0 ? scheduledEmi + extraMonthly : 0;

  // 3. Simulate repayment without extra pay (baseline) and with extra pay (actual)
  const baselineRepay =
    effectivePrincipalForEmi > 0 && emiFeasible
      ? simulateRepayment(
          studySim.capitalizedPrincipal,
          nonCapSI,
          monthlyRate,
          scheduledEmi,
          effectiveRepaymentMonths + 12,
          moratoriumMonths,
          studySim.totalPaid,
          studySim.totalInterestAccrued
        )
      : { rows: [], repaymentInterestTotal: 0, totalPaidDuringRepayment: 0, actualMonths: 0, cleared: false };

  const actualRepay =
    effectivePrincipalForEmi > 0 && emiFeasible
      ? simulateRepayment(
          studySim.capitalizedPrincipal,
          nonCapSI,
          monthlyRate,
          actualMonthlyOutflow,
          effectiveRepaymentMonths + 12,
          moratoriumMonths,
          studySim.totalPaid,
          studySim.totalInterestAccrued
        )
      : baselineRepay;

  const schedule = [...studySim.rows, ...actualRepay.rows];

  const monthsSavedByExtraPay =
    extraMonthly > 0 && emiFeasible
      ? Math.max(0, baselineRepay.actualMonths - actualRepay.actualMonths)
      : 0;
  const interestSavedByExtraPay =
    extraMonthly > 0 && emiFeasible
      ? Math.max(0, baselineRepay.repaymentInterestTotal - actualRepay.repaymentInterestTotal)
      : 0;

  // 4. Zero-study-payment comparison baseline
  const zeroStudySim = simulateMoratorium(
    principal,
    monthlyRate,
    moratoriumMonths,
    0,
    input.capitalizeUnpaidInterest
  );
  const zeroNonCapSI = input.capitalizeUnpaidInterest ? 0 : zeroStudySim.unpaidAtGraduation;
  const zeroEffectivePrincipal = zeroStudySim.capitalizedPrincipal + zeroNonCapSI;
  const zeroTenure =
    input.calcMode === 'target-emi'
      ? solveTenureForEmi(zeroEffectivePrincipal, annualRate, Math.max(scheduledEmi, zeroEffectivePrincipal * monthlyRate + 1)).months ?? effectiveRepaymentMonths
      : Math.max(1, Math.round(input.repaymentMonths));
  const zeroPayEmi = calculateStandardEmi(zeroEffectivePrincipal, monthlyRate, zeroTenure);
  const zeroRepay =
    zeroEffectivePrincipal > 0
      ? simulateRepayment(
          zeroStudySim.capitalizedPrincipal,
          zeroNonCapSI,
          monthlyRate,
          zeroPayEmi,
          zeroTenure + 12,
          moratoriumMonths,
          0,
          zeroStudySim.totalInterestAccrued
        )
      : { repaymentInterestTotal: 0, totalPaidDuringRepayment: 0 };

  const totalInterestAllPhases = studySim.totalInterestAccrued + actualRepay.repaymentInterestTotal;
  const totalPayable = studySim.totalPaid + actualRepay.totalPaidDuringRepayment;
  const zeroPayTotalInterest = zeroStudySim.totalInterestAccrued + zeroRepay.repaymentInterestTotal;
  const zeroPayTotalPayable = zeroRepay.totalPaidDuringRepayment;

  // 5. Salary conversions & affordability
  const emiInSalaryCurrency = scheduledEmi * fx;
  const actualOutflowInSalaryCurrency = actualMonthlyOutflow * fx;
  const salarySharePct =
    input.monthlySalary > 0 ? (actualOutflowInSalaryCurrency / input.monthlySalary) * 100 : 0;
  const postEmiSalaryRemaining = input.monthlySalary - actualOutflowInSalaryCurrency;

  let affordabilityStatus: EducationLoanResult['affordabilityStatus'] = 'no-salary';
  if (input.monthlySalary > 0) {
    if (salarySharePct > 100) affordabilityStatus = 'unaffordable';
    else if (salarySharePct > 45) affordabilityStatus = 'stretched';
    else if (salarySharePct > 30) affordabilityStatus = 'moderate';
    else affordabilityStatus = 'comfortable';
  }

  // 6. Group yearly summary
  const yearMap = new Map<number, LoanScheduleRow[]>();
  for (const row of schedule) {
    const arr = yearMap.get(row.yearIndex) ?? [];
    arr.push(row);
    yearMap.set(row.yearIndex, arr);
  }
  const yearlySchedule: LoanYearRow[] = Array.from(yearMap.entries()).map(([yearIndex, rows]) => {
    const hasStudy = rows.some((r) => r.phase === 'study');
    const hasRepay = rows.some((r) => r.phase === 'repayment');
    return {
      yearIndex,
      phase: hasStudy && hasRepay ? 'mixed' : hasStudy ? 'study' : 'repayment',
      totalPaid: rows.reduce((s, r) => s + r.payment, 0),
      interestAccrued: rows.reduce((s, r) => s + r.interestAccrued, 0),
      principalReduced: rows.reduce((s, r) => s + r.paidTowardPrincipal, 0),
      endingBalance: rows[rows.length - 1]?.totalBalance ?? 0,
    };
  });

  return {
    moratoriumMonths,
    totalStudyInterestAccrued: studySim.totalInterestAccrued,
    totalPaidDuringStudy: studySim.totalPaid,
    unpaidStudyInterestAtGraduation: studySim.unpaidAtGraduation,
    principalAfterStudyBeforeCap: studySim.principalAfterStudyBeforeCap,
    capitalizedPrincipal: studySim.capitalizedPrincipal,
    monthlySimpleInterestInitial: principal * monthlyRate,
    effectiveRepaymentMonths: actualRepay.actualMonths || effectiveRepaymentMonths,
    scheduledEmi,
    actualMonthlyOutflow,
    minimumViableEmi,
    emiFeasible,
    repaymentInterestTotal: actualRepay.repaymentInterestTotal,
    totalInterestAllPhases,
    totalPayable,
    monthsSavedByExtraPay,
    interestSavedByExtraPay,
    emiInSalaryCurrency,
    actualOutflowInSalaryCurrency,
    salarySharePct,
    postEmiSalaryRemaining,
    affordabilityStatus,
    studyComparison: {
      zeroPayCapitalizedPrincipal: zeroStudySim.capitalizedPrincipal,
      zeroPayEmi,
      zeroPayTotalInterest,
      zeroPayTotalPayable,
      interestSavedByStudyPay: Math.max(0, zeroPayTotalInterest - totalInterestAllPhases),
      emiDifference: Math.max(0, zeroPayEmi - scheduledEmi),
      principalDifference: Math.max(0, zeroStudySim.capitalizedPrincipal - studySim.capitalizedPrincipal),
    },
    schedule,
    yearlySchedule,
  };
}

export function exportLoanScheduleCSV(
  schedule: LoanScheduleRow[],
  currency: CurrencyCode
): string {
  const headers = [
    'Month',
    'Year',
    'Phase',
    `Opening Principal (${currency})`,
    `Interest Accrued (${currency})`,
    `Payment (${currency})`,
    `Paid Toward SI (${currency})`,
    `Paid Toward Principal (${currency})`,
    `Closing Balance (${currency})`,
  ];

  const rows = schedule.map((r) => [
    r.monthIndex,
    r.yearIndex,
    r.phase,
    r.openingPrincipal.toFixed(2),
    r.interestAccrued.toFixed(2),
    r.payment.toFixed(2),
    r.paidTowardSI.toFixed(2),
    r.paidTowardPrincipal.toFixed(2),
    r.totalBalance.toFixed(2),
  ]);

  return [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
}

export function formatMonthsDuration(totalMonths: number): string {
  const rounded = Math.max(0, Math.round(totalMonths));
  const years = Math.floor(rounded / 12);
  const months = rounded % 12;
  if (years === 0) return `${months}m`;
  if (months === 0) return `${years}y`;
  return `${years}y ${months}m`;
}

export function formatLoanMoney(amount: number, currency: CurrencyCode): string {
  return formatCurrency(amount, currency);
}
