import { useEffect, useMemo, useState } from 'react';
import {
  GraduationCap,
  Percent,
  CalendarClock,
  Wallet,
  ArrowRightLeft,
  Sparkles,
  Download,
  Repeat,
  AlertTriangle,
  TrendingDown,
  ChevronDown,
  ChevronUp,
  RefreshCw,
} from 'lucide-react';
import { format } from 'date-fns';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { toast } from 'sonner';
import { useApp } from '@/contexts/AppContext';
import {
  CURRENCIES,
  CurrencyCode,
  PRIMARY_SALARY_CURRENCIES,
  formatCurrency,
  getCurrencySymbol,
  getDefaultExchangeRate,
  getTodayDateKey,
} from '@/lib/format';
import {
  calculateEducationLoan,
  EducationLoanInput,
  exportLoanScheduleCSV,
  formatMonthsDuration,
  getCurrencyLoanPreset,
} from '@/lib/loan';
import { getEducationLoanPlan, saveEducationLoanPlan } from '@/lib/db';
import { cn } from '@/lib/utils';

interface RangeControlProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  prefix?: string;
  suffix?: string;
  helper?: string;
  onChange: (next: number) => void;
}

function RangeControl({
  label,
  value,
  min,
  max,
  step,
  prefix,
  suffix,
  helper,
  onChange,
}: RangeControlProps) {
  const clampedSliderValue = Math.min(max, Math.max(min, Number.isFinite(value) ? value : min));

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs md:text-sm font-medium text-foreground">{label}</label>
        <div className="relative flex items-center">
          {prefix && (
            <span className="absolute left-2.5 text-xs font-medium text-muted-foreground pointer-events-none">
              {prefix}
            </span>
          )}
          <input
            type="number"
            inputMode="decimal"
            min={min}
            step={step}
            value={Number.isFinite(value) ? value : 0}
            onChange={(e) => {
              const parsed = parseFloat(e.target.value);
              onChange(Number.isFinite(parsed) ? Math.max(0, parsed) : 0);
            }}
            aria-label={label}
            className={cn(
              'w-32 sm:w-36 py-1.5 rounded-lg bg-secondary/80 border border-border/60 text-sm font-semibold tabular-nums text-right outline-none focus:border-primary',
              prefix ? 'pl-6 pr-2.5' : 'px-2.5',
              suffix ? 'pr-7' : ''
            )}
          />
          {suffix && (
            <span className="absolute right-2.5 text-xs font-medium text-muted-foreground pointer-events-none">
              {suffix}
            </span>
          )}
        </div>
      </div>

      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={clampedSliderValue}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        aria-label={`${label} slider`}
        className="w-full h-2 rounded-lg appearance-none cursor-pointer bg-secondary accent-primary"
      />

      {helper && <p className="text-[11px] text-muted-foreground">{helper}</p>}
    </div>
  );
}

function buildInitialPlan(currency: CurrencyCode): EducationLoanInput {
  const preset = getCurrencyLoanPreset(currency);
  return {
    loanCurrency: currency,
    salaryCurrency: currency,
    exchangeRate: 1,
    principal: preset.defaultPrincipal,
    annualRate: 9.5,
    studyMonths: 24,
    graceMonths: 6,
    studyMonthlyPayment: 0,
    capitalizeUnpaidInterest: true,
    repaymentMonths: 84,
    calcMode: 'tenure',
    targetEmi: Math.round(preset.defaultPrincipal * 0.018),
    extraRepaymentMonthly: 0,
    monthlySalary: preset.defaultSalary,
    targetSalaryPct: 30,
  };
}

export default function LoanCalculator() {
  const { preferences, addRecurringRule, fxSnapshot, fxRefreshing, refreshFxRates, convertMoney } = useApp();
  const [plan, setPlan] = useState<EducationLoanInput>(() =>
    buildInitialPlan(preferences.currency)
  );
  const [hydrated, setHydrated] = useState(false);
  const [customFxLocked, setCustomFxLocked] = useState(false);
  const [scheduleView, setScheduleView] = useState<'yearly' | 'monthly'>('yearly');
  const [showAllMonths, setShowAllMonths] = useState(false);

  useEffect(() => {
    let active = true;
    getEducationLoanPlan()
      .then((saved) => {
        if (!active) return;
        if (saved && typeof saved.principal === 'number') {
          setPlan((prev) => ({ ...prev, ...saved }));
        }
      })
      .finally(() => {
        if (active) setHydrated(true);
      });
    return () => {
      active = false;
    };
  }, []);

  // Keep exchange rate automatically synced with live INR rates unless user entered a custom override
  useEffect(() => {
    if (customFxLocked) return;
    const liveRate = getDefaultExchangeRate(
      plan.loanCurrency,
      plan.salaryCurrency,
      fxSnapshot.ratesToInr
    );
    setPlan((prev) =>
      Math.abs(prev.exchangeRate - liveRate) > 0.0001
        ? { ...prev, exchangeRate: liveRate }
        : prev
    );
  }, [fxSnapshot.ratesToInr, plan.loanCurrency, plan.salaryCurrency, customFxLocked]);

  useEffect(() => {
    if (!hydrated) return;
    const timer = window.setTimeout(() => {
      void saveEducationLoanPlan(plan);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [plan, hydrated]);

  const loanPreset = useMemo(() => getCurrencyLoanPreset(plan.loanCurrency), [plan.loanCurrency]);
  const salaryPreset = useMemo(() => getCurrencyLoanPreset(plan.salaryCurrency), [plan.salaryCurrency]);
  const loanSymbol = getCurrencySymbol(plan.loanCurrency);
  const salarySymbol = getCurrencySymbol(plan.salaryCurrency);
  const isCrossCurrency = plan.loanCurrency !== plan.salaryCurrency;

  const result = useMemo(() => calculateEducationLoan(plan), [plan]);

  const fmtLoan = (val: number, compact = false) =>
    formatCurrency(val, plan.loanCurrency, { compact, hide: preferences.hideBalances });

  const fmtSalary = (val: number, compact = false) =>
    formatCurrency(val, plan.salaryCurrency, { compact, hide: preferences.hideBalances });

  const fmtInr = (val: number, compact = false) =>
    formatCurrency(val, 'INR', { compact, hide: preferences.hideBalances });

  const salaryInInr = useMemo(
    () => convertMoney(plan.monthlySalary, plan.salaryCurrency, 'INR'),
    [convertMoney, plan.monthlySalary, plan.salaryCurrency]
  );

  const emiInInr = useMemo(
    () => convertMoney(result.actualMonthlyOutflow, plan.loanCurrency, 'INR'),
    [convertMoney, result.actualMonthlyOutflow, plan.loanCurrency]
  );

  const updatePlan = (patch: Partial<EducationLoanInput>) => {
    setPlan((prev) => ({ ...prev, ...patch }));
  };

  const handleLoanCurrencyChange = (nextCurrency: CurrencyCode) => {
    const nextPreset = getCurrencyLoanPreset(nextCurrency);
    const nextFx = getDefaultExchangeRate(nextCurrency, plan.salaryCurrency, fxSnapshot.ratesToInr);
    const oldDefault = loanPreset.defaultPrincipal || 1;
    const ratio = plan.principal / oldDefault;
    const scaledPrincipal = Math.max(
      nextPreset.principalStep,
      Math.round((nextPreset.defaultPrincipal * ratio) / nextPreset.principalStep) *
        nextPreset.principalStep
    );

    setCustomFxLocked(false);
    setPlan((prev) => ({
      ...prev,
      loanCurrency: nextCurrency,
      exchangeRate: nextFx,
      principal: Math.min(nextPreset.maxPrincipal * 2, scaledPrincipal),
      studyMonthlyPayment: 0,
      extraRepaymentMonthly: 0,
      targetEmi: Math.round(scaledPrincipal * 0.018),
    }));
  };

  const handleSalaryCurrencyChange = (nextCurrency: CurrencyCode) => {
    if (nextCurrency === plan.salaryCurrency) return;
    const nextFx = getDefaultExchangeRate(plan.loanCurrency, nextCurrency, fxSnapshot.ratesToInr);
    const convertedSalary = convertMoney(plan.monthlySalary, plan.salaryCurrency, nextCurrency);
    const nextPreset = getCurrencyLoanPreset(nextCurrency);
    const roundedSalary =
      convertedSalary > 0
        ? Math.max(100, Math.round(convertedSalary / 50) * 50)
        : nextPreset.defaultSalary;

    setCustomFxLocked(false);
    setPlan((prev) => ({
      ...prev,
      salaryCurrency: nextCurrency,
      exchangeRate: nextFx,
      monthlySalary: roundedSalary,
    }));
  };

  const applySalaryAllocationToEmi = (pct: number) => {
    const fx = plan.exchangeRate > 0 ? plan.exchangeRate : 1;
    const emiInLoan = (plan.monthlySalary * (pct / 100)) / fx;
    updatePlan({
      targetSalaryPct: pct,
      calcMode: 'target-emi',
      targetEmi: Math.max(1, Math.round(emiInLoan)),
    });
  };

  const handleSwitchCalcMode = (mode: 'tenure' | 'target-emi') => {
    if (mode === 'target-emi') {
      updatePlan({
        calcMode: 'target-emi',
        targetEmi: Math.max(
          Math.ceil(result.minimumViableEmi + 1),
          Math.round(result.scheduledEmi)
        ),
      });
    } else {
      updatePlan({
        calcMode: 'tenure',
        repaymentMonths: Math.max(12, Math.min(240, result.effectiveRepaymentMonths || 84)),
      });
    }
  };

  const handleExportSchedule = () => {
    const csv = exportLoanScheduleCSV(result.schedule, plan.loanCurrency);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `education-loan-schedule-${plan.loanCurrency}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success('Loan schedule exported as CSV');
  };

  const handleAddToRecurring = async () => {
    const amountInLedgerCurrency = Math.round(
      convertMoney(result.actualMonthlyOutflow, plan.loanCurrency, preferences.currency)
    );

    if (amountInLedgerCurrency <= 0) return;

    await addRecurringRule({
      type: 'expense',
      amount: amountInLedgerCurrency,
      category: 'education',
      paymentMethod: preferences.defaultPaymentMethod,
      note: 'Education Loan EMI',
      frequency: 'monthly',
      nextDueDate: getTodayDateKey(),
      active: true,
    });
    toast.success('Added Education Loan EMI to Recurring Bills');
  };

  // Cost composition bar percentages
  const totalOutflowBase = Math.max(1, plan.principal + result.totalInterestAllPhases);
  const principalPaidDownInStudy = Math.max(0, plan.principal - result.principalAfterStudyBeforeCap);
  const remainingOriginalPrincipal = Math.max(0, plan.principal - principalPaidDownInStudy);
  const studyInterestSharePct = (result.totalStudyInterestAccrued / totalOutflowBase) * 100;
  const repayInterestSharePct = (result.repaymentInterestTotal / totalOutflowBase) * 100;
  const principalSharePct = Math.max(0, 100 - studyInterestSharePct - repayInterestSharePct);

  // Chart data (sampled cleanly by year or every month if short)
  const chartData = useMemo(() => {
    if (result.schedule.length === 0) return [];
    return result.schedule
      .filter((row, idx) => row.monthIndex === 1 || row.monthIndex % 3 === 0 || idx === result.schedule.length - 1)
      .map((row) => ({
        label: `M${row.monthIndex}`,
        principal: Math.round(row.closingPrincipal),
        unpaidSI: Math.round(row.closingUnpaidSI),
        interestPaid: Math.round(row.cumulativeInterest),
      }));
  }, [result.schedule]);

  const maxMonthlySI = Math.round(result.monthlySimpleInterestInitial);
  const maxEmiSlider = Math.max(
    Math.round(plan.principal * 0.05),
    Math.round(result.minimumViableEmi * 3),
    loanPreset.principalStep * 2
  );

  const affordabilityConfig = {
    comfortable: { label: 'Comfortable (<=30%)', bar: 'bg-income', badge: 'bg-income/15 text-income' },
    moderate: { label: 'Balanced (31–45%)', bar: 'bg-chart-3', badge: 'bg-chart-3/15 text-chart-3' },
    stretched: { label: 'Stretched (>45%)', bar: 'bg-expense', badge: 'bg-expense/15 text-expense' },
    unaffordable: { label: 'Exceeds Salary', bar: 'bg-destructive', badge: 'bg-destructive/15 text-destructive' },
    'no-salary': { label: 'Enter Salary', bar: 'bg-muted', badge: 'bg-secondary text-muted-foreground' },
  }[result.affordabilityStatus];

  const visibleMonthlyRows = showAllMonths ? result.schedule : result.schedule.slice(0, 24);

  return (
    <div className="space-y-5 md:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/15 flex items-center justify-center flex-shrink-0">
            <GraduationCap className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-bold">Education Loan Planner</h1>
            <p className="text-xs md:text-sm text-muted-foreground">
              Interactive study-period SI, principal impact &amp; salary affordability
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExportSchedule}
            className="btn-secondary py-2 px-3 text-xs flex items-center gap-1.5 min-h-[38px]"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => void handleAddToRecurring()}
            className="btn-primary py-2 px-3 text-xs flex items-center gap-1.5 min-h-[38px]"
          >
            <Repeat className="w-3.5 h-3.5" />
            Track EMI
          </button>
        </div>
      </div>

      {/* Live Summary KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <div className="stat-card profit-gradient">
          <p className="text-xs text-muted-foreground font-medium">Monthly Repayment</p>
          <p className="text-xl md:text-2xl font-bold text-primary tabular-nums mt-1 truncate">
            {result.emiFeasible ? fmtLoan(result.actualMonthlyOutflow) : 'Too Low'}
          </p>
          <p className="text-[11px] text-muted-foreground mt-1 truncate">
            {isCrossCurrency && result.emiFeasible
              ? `≈ ${fmtSalary(result.actualOutflowInSalaryCurrency)}/mo`
              : plan.extraRepaymentMonthly > 0
                ? `EMI ${fmtLoan(result.scheduledEmi)} + ${fmtLoan(plan.extraRepaymentMonthly)}`
                : `Starts after ${result.moratoriumMonths}m`}
          </p>
        </div>

        <div className="stat-card income-gradient">
          <p className="text-xs text-muted-foreground font-medium">Repayment Principal</p>
          <p className="text-xl md:text-2xl font-bold tabular-nums mt-1 truncate">
            {fmtLoan(result.capitalizedPrincipal)}
          </p>
          <p className="text-[11px] text-muted-foreground mt-1 truncate">
            {result.unpaidStudyInterestAtGraduation > 0
              ? `+${fmtLoan(result.unpaidStudyInterestAtGraduation)} unpaid SI`
              : principalPaidDownInStudy > 0
                ? `${fmtLoan(principalPaidDownInStudy)} paid early`
                : '0 SI capitalized'}
          </p>
        </div>

        <div className="stat-card expense-gradient">
          <p className="text-xs text-muted-foreground font-medium">Total Interest</p>
          <p className="text-xl md:text-2xl font-bold text-expense tabular-nums mt-1 truncate">
            {fmtLoan(result.totalInterestAllPhases)}
          </p>
          <p className="text-[11px] text-muted-foreground mt-1 truncate">
            Study SI: {fmtLoan(result.totalStudyInterestAccrued)}
          </p>
        </div>

        <div className="stat-card savings-gradient">
          <p className="text-xs text-muted-foreground font-medium">Payoff Timeline</p>
          <p className="text-xl md:text-2xl font-bold tabular-nums mt-1">
            {result.emiFeasible ? formatMonthsDuration(result.effectiveRepaymentMonths) : 'Never'}
          </p>
          <p className="text-[11px] text-muted-foreground mt-1 truncate">
            {result.monthsSavedByExtraPay > 0
              ? `${result.monthsSavedByExtraPay}m saved via prepay`
              : `Total ${formatMonthsDuration(result.moratoriumMonths + result.effectiveRepaymentMonths)}`}
          </p>
        </div>
      </div>

      {/* Dynamic Cost Breakdown Bar + Salary Affordability Bar */}
      <div className="grid md:grid-cols-2 gap-4">
        <div className="glass-card rounded-2xl p-4 md:p-5 space-y-3">
          <div className="flex items-center justify-between text-xs md:text-sm">
            <span className="font-semibold">Total Cost Breakdown</span>
            <span className="font-bold tabular-nums">{fmtLoan(result.totalPayable)} total</span>
          </div>

          <div className="h-3.5 w-full rounded-full bg-secondary overflow-hidden flex">
            <div
              className="h-full bg-primary transition-all duration-300"
              style={{ width: `${principalSharePct}%` }}
              title="Principal"
            />
            {studyInterestSharePct > 0 && (
              <div
                className="h-full bg-chart-3 transition-all duration-300"
                style={{ width: `${studyInterestSharePct}%` }}
                title="Study Period Simple Interest"
              />
            )}
            {repayInterestSharePct > 0 && (
              <div
                className="h-full bg-expense transition-all duration-300"
                style={{ width: `${repayInterestSharePct}%` }}
                title="Repayment Interest"
              />
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 text-[11px] md:text-xs">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-primary flex-shrink-0" />
              <span className="text-muted-foreground truncate">
                Principal ({fmtLoan(remainingOriginalPrincipal + principalPaidDownInStudy, true)})
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-chart-3 flex-shrink-0" />
              <span className="text-muted-foreground truncate">
                Study SI ({fmtLoan(result.totalStudyInterestAccrued, true)})
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-expense flex-shrink-0" />
              <span className="text-muted-foreground truncate">
                Repay Int ({fmtLoan(result.repaymentInterestTotal, true)})
              </span>
            </div>
          </div>
        </div>

        <div className="glass-card rounded-2xl p-4 md:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs md:text-sm font-semibold">Salary Affordability</span>
            <span className={cn('text-[11px] font-semibold px-2.5 py-0.5 rounded-full', affordabilityConfig.badge)}>
              {affordabilityConfig.label}
            </span>
          </div>

          <div className="h-3.5 w-full rounded-full bg-secondary overflow-hidden">
            <div
              className={cn('h-full rounded-full transition-all duration-300', affordabilityConfig.bar)}
              style={{ width: `${Math.min(100, Math.max(0, result.salarySharePct))}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[11px] md:text-xs text-muted-foreground tabular-nums">
            <span>
              EMI takes <strong className="text-foreground">{result.salarySharePct.toFixed(1)}%</strong> of salary
            </span>
            <span>
              {result.postEmiSalaryRemaining >= 0
                ? `Leftover: ${fmtSalary(result.postEmiSalaryRemaining)}`
                : `Shortfall: ${fmtSalary(Math.abs(result.postEmiSalaryRemaining))}`}
            </span>
          </div>
        </div>
      </div>

      {/* Controls Grid */}
      <div className="grid lg:grid-cols-2 gap-4 md:gap-6">
        {/* Left Column: Loan & Study Period */}
        <div className="space-y-4">
          {/* Currencies & Principal */}
          <div className="glass-card rounded-2xl p-4 md:p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ArrowRightLeft className="w-4 h-4 text-primary" />
                <h2 className="text-base font-semibold">Loan &amp; Currencies</h2>
              </div>
              <button
                type="button"
                onClick={() => void refreshFxRates(true)}
                disabled={fxRefreshing}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline disabled:opacity-50"
              >
                <RefreshCw className={cn('w-3.5 h-3.5', fxRefreshing && 'animate-spin')} />
                {fxRefreshing ? 'Updating...' : 'Refresh FX'}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-muted-foreground mb-1">Loan Currency</label>
                <select
                  value={plan.loanCurrency}
                  onChange={(e) => handleLoanCurrencyChange(e.target.value as CurrencyCode)}
                  className="input-field py-2 text-xs md:text-sm"
                >
                  {Object.values(CURRENCIES).map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} ({c.symbol})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-muted-foreground mb-1">Salary Currency</label>
                <select
                  value={plan.salaryCurrency}
                  onChange={(e) => handleSalaryCurrencyChange(e.target.value as CurrencyCode)}
                  className="input-field py-2 text-xs md:text-sm"
                >
                  {Object.values(CURRENCIES).map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} ({c.symbol})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Live INR Exchange Rate Strip */}
            <div className="p-3 rounded-xl bg-secondary/50 border border-border/60 space-y-2">
              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span className="font-medium text-foreground">
                  Live Rates to INR ({fxSnapshot.source})
                </span>
                <span>
                  Updated {format(new Date(fxSnapshot.updatedAt), 'h:mm a')}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {PRIMARY_SALARY_CURRENCIES.filter((c) => c !== 'INR').map((code) => (
                  <span
                    key={code}
                    className="px-2 py-0.5 rounded-md bg-white border border-border/70 text-[11px] font-medium tabular-nums"
                  >
                    1 {code} = ₹{(fxSnapshot.ratesToInr[code] ?? 0).toFixed(2)}
                  </span>
                ))}
              </div>
            </div>

            {isCrossCurrency && (
              <div className="p-3 rounded-xl bg-secondary/60 flex items-center justify-between gap-3">
                <span className="text-xs text-muted-foreground">
                  1 {plan.loanCurrency} in {plan.salaryCurrency}
                </span>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0.0001"
                    value={plan.exchangeRate}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      setCustomFxLocked(true);
                      updatePlan({ exchangeRate: Number.isFinite(val) && val > 0 ? val : 1 });
                    }}
                    className="w-24 py-1 px-2 rounded-lg bg-background border border-border text-xs font-semibold tabular-nums text-right"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setCustomFxLocked(false);
                      updatePlan({
                        exchangeRate: getDefaultExchangeRate(
                          plan.loanCurrency,
                          plan.salaryCurrency,
                          fxSnapshot.ratesToInr
                        ),
                      });
                    }}
                    className="text-[11px] text-primary hover:underline"
                  >
                    Live
                  </button>
                </div>
              </div>
            )}

            <RangeControl
              label="Loan Amount"
              value={plan.principal}
              min={loanPreset.principalStep}
              max={loanPreset.maxPrincipal}
              step={loanPreset.principalStep}
              prefix={loanSymbol}
              onChange={(principal) => updatePlan({ principal })}
            />

            <RangeControl
              label="Annual Interest Rate"
              value={plan.annualRate}
              min={1}
              max={20}
              step={0.05}
              suffix="%"
              helper={`Initial monthly Simple Interest: ${fmtLoan(result.monthlySimpleInterestInitial)}/mo`}
              onChange={(annualRate) => updatePlan({ annualRate })}
            />
          </div>

          {/* Study Period & SI Control */}
          <div className="glass-card rounded-2xl p-4 md:p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-chart-3" />
                <h2 className="text-base font-semibold">Study Period &amp; Simple Interest</h2>
              </div>
              <span className="text-xs font-medium text-muted-foreground">
                {result.moratoriumMonths}m total
              </span>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <RangeControl
                label="Course Duration"
                value={plan.studyMonths}
                min={0}
                max={60}
                step={3}
                suffix="m"
                onChange={(studyMonths) => updatePlan({ studyMonths })}
              />
              <RangeControl
                label="Grace Period"
                value={plan.graceMonths}
                min={0}
                max={24}
                step={1}
                suffix="m"
                onChange={(graceMonths) => updatePlan({ graceMonths })}
              />
            </div>

            <RangeControl
              label="Monthly Paid During Study"
              value={plan.studyMonthlyPayment}
              min={0}
              max={Math.max(maxMonthlySI * 2, loanPreset.principalStep)}
              step={Math.max(100, Math.round(maxMonthlySI / 20) || 100)}
              prefix={loanSymbol}
              helper="Covers accrued Simple Interest first; any surplus directly reduces your Principal!"
              onChange={(studyMonthlyPayment) => updatePlan({ studyMonthlyPayment })}
            />

            {/* 1-Tap Study Payment Presets */}
            <div className="flex flex-wrap gap-1.5">
              {[
                { label: `${loanSymbol}0 (Defer)`, val: 0 },
                { label: '50% SI', val: Math.round(maxMonthlySI * 0.5) },
                { label: 'Full SI (0 Cap)', val: maxMonthlySI },
                { label: 'SI + 25%', val: Math.round(maxMonthlySI * 1.25) },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => updatePlan({ studyMonthlyPayment: preset.val })}
                  className={cn(
                    'px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors',
                    Math.abs(plan.studyMonthlyPayment - preset.val) < 5
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-secondary hover:bg-secondary/80'
                  )}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <label className="flex items-center justify-between p-3 rounded-xl bg-secondary/50 cursor-pointer">
              <div>
                <p className="text-xs md:text-sm font-medium">Capitalize unpaid SI at graduation</p>
                <p className="text-[11px] text-muted-foreground">
                  Standard bank rule: unpaid study SI is added to Principal when EMI starts
                </p>
              </div>
              <input
                type="checkbox"
                checked={plan.capitalizeUnpaidInterest}
                onChange={(e) => updatePlan({ capitalizeUnpaidInterest: e.target.checked })}
                className="w-4 h-4 accent-primary rounded ml-3"
              />
            </label>
          </div>
        </div>

        {/* Right Column: Dynamic Repayment & Salary */}
        <div className="space-y-4">
          {/* Repayment Controls */}
          <div className="glass-card rounded-2xl p-4 md:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Percent className="w-4 h-4 text-primary" />
                <h2 className="text-base font-semibold">Repayment Mode</h2>
              </div>
            </div>

            <div className="flex gap-2 p-1 bg-secondary rounded-xl">
              <button
                type="button"
                onClick={() => handleSwitchCalcMode('tenure')}
                className={cn(
                  'flex-1 py-2 rounded-lg text-xs md:text-sm font-medium transition-colors',
                  plan.calcMode === 'tenure'
                    ? 'bg-background shadow-sm text-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                Set Tenure → Solve EMI
              </button>
              <button
                type="button"
                onClick={() => handleSwitchCalcMode('target-emi')}
                className={cn(
                  'flex-1 py-2 rounded-lg text-xs md:text-sm font-medium transition-colors',
                  plan.calcMode === 'target-emi'
                    ? 'bg-background shadow-sm text-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                Set Monthly Pay → Solve Time
              </button>
            </div>

            {plan.calcMode === 'tenure' ? (
              <RangeControl
                label="Repayment Tenure"
                value={plan.repaymentMonths}
                min={12}
                max={240}
                step={6}
                suffix="m"
                helper={`${formatMonthsDuration(plan.repaymentMonths)} (${(plan.repaymentMonths / 12).toFixed(1)} years)`}
                onChange={(repaymentMonths) => updatePlan({ repaymentMonths })}
              />
            ) : (
              <div className="space-y-2">
                <RangeControl
                  label="Target Monthly Repayment"
                  value={plan.targetEmi}
                  min={Math.max(100, Math.round(result.minimumViableEmi))}
                  max={maxEmiSlider}
                  step={Math.max(100, Math.round(maxEmiSlider / 80))}
                  prefix={loanSymbol}
                  helper={
                    result.emiFeasible
                      ? `Pays off loan in ${formatMonthsDuration(result.effectiveRepaymentMonths)}`
                      : undefined
                  }
                  onChange={(targetEmi) => updatePlan({ targetEmi })}
                />
                {!result.emiFeasible && (
                  <div className="flex items-center gap-2 p-2.5 rounded-xl bg-destructive/15 text-destructive text-xs">
                    <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                    <span>
                      Monthly payment must exceed {fmtLoan(Math.ceil(result.minimumViableEmi + 1))} (monthly interest) to reduce principal.
                    </span>
                  </div>
                )}
              </div>
            )}

            <RangeControl
              label="Extra Monthly Prepayment (Optional)"
              value={plan.extraRepaymentMonthly}
              min={0}
              max={Math.max(Math.round(result.scheduledEmi * 1.5), loanPreset.principalStep)}
              step={Math.max(100, Math.round((result.scheduledEmi || 1000) / 10))}
              prefix={loanSymbol}
              helper={
                result.interestSavedByExtraPay > 0
                  ? `Saves ${result.monthsSavedByExtraPay} months and ${fmtLoan(result.interestSavedByExtraPay)} in interest!`
                  : 'Pay extra each month toward principal to close the loan faster'
              }
              onChange={(extraRepaymentMonthly) => updatePlan({ extraRepaymentMonthly })}
            />
          </div>

          {/* Salary Planner */}
          <div className="glass-card rounded-2xl p-4 md:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Wallet className="w-4 h-4 text-income" />
                <h2 className="text-base font-semibold">Salary-Based Repayment Planner</h2>
              </div>
              {plan.salaryCurrency !== 'INR' && (
                <span className="text-[11px] font-semibold text-primary tabular-nums">
                  ≈ {fmtInr(salaryInInr)}/mo
                </span>
              )}
            </div>

            {/* Quick Salary Currency Switch */}
            <div className="flex flex-wrap gap-1.5">
              {PRIMARY_SALARY_CURRENCIES.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => handleSalaryCurrencyChange(code)}
                  className={cn(
                    'px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors',
                    plan.salaryCurrency === code
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-secondary hover:bg-secondary/80 text-foreground'
                  )}
                >
                  {code} ({CURRENCIES[code].symbol})
                </button>
              ))}
            </div>

            <RangeControl
              label={`Expected Monthly Take-Home Salary (${plan.salaryCurrency})`}
              value={plan.monthlySalary}
              min={0}
              max={Math.max(salaryPreset.maxSalary, Math.ceil(plan.monthlySalary * 1.2))}
              step={salaryPreset.salaryStep}
              prefix={salarySymbol}
              helper={
                plan.salaryCurrency !== 'INR'
                  ? `In INR: ${fmtInr(salaryInInr)}/mo (1 ${plan.salaryCurrency} = ₹${(fxSnapshot.ratesToInr[plan.salaryCurrency] ?? 1).toFixed(2)})`
                  : plan.loanCurrency !== 'INR'
                    ? `Loan EMI in INR: ${fmtInr(emiInInr)}/mo`
                    : undefined
              }
              onChange={(monthlySalary) => updatePlan({ monthlySalary })}
            />

            <RangeControl
              label="Target Salary % for Loan EMI"
              value={plan.targetSalaryPct}
              min={10}
              max={70}
              step={5}
              suffix="%"
              helper={
                plan.salaryCurrency !== 'INR'
                  ? `Target EMI budget: ${fmtSalary((plan.monthlySalary * plan.targetSalaryPct) / 100)}/mo (≈ ${fmtInr((salaryInInr * plan.targetSalaryPct) / 100)}/mo)`
                  : `Target EMI budget: ${fmtSalary((plan.monthlySalary * plan.targetSalaryPct) / 100)}/mo`
              }
              onChange={(targetSalaryPct) => updatePlan({ targetSalaryPct })}
            />

            <button
              type="button"
              disabled={plan.monthlySalary <= 0}
              onClick={() => applySalaryAllocationToEmi(plan.targetSalaryPct)}
              className="btn-secondary w-full py-2.5 text-xs md:text-sm flex items-center justify-center gap-2"
            >
              <Sparkles className="w-4 h-4 text-primary" />
              Set Repayment to {plan.targetSalaryPct}% of Salary ({fmtSalary((plan.monthlySalary * plan.targetSalaryPct) / 100)}/mo)
            </button>
          </div>
        </div>
      </div>

      {/* Study-Period Influence Comparison */}
      {result.moratoriumMonths > 0 && (
        <div className="glass-card rounded-2xl p-4 md:p-5 space-y-3">
          <div className="flex items-center gap-2">
            <TrendingDown className="w-4 h-4 text-income" />
            <h3 className="text-sm md:text-base font-semibold">
              Study-Period Impact: Paying {fmtLoan(plan.studyMonthlyPayment)}/mo vs {loanSymbol}0
            </h3>
          </div>

          <div className="grid grid-cols-3 gap-2.5 md:gap-4">
            <div className="p-3 rounded-xl bg-secondary/50">
              <p className="text-[11px] text-muted-foreground">Principal Reduced</p>
              <p className="text-sm md:text-base font-bold text-income tabular-nums">
                {fmtLoan(result.studyComparison.principalDifference)}
              </p>
              <p className="text-[10px] text-muted-foreground truncate">
                vs {fmtLoan(result.studyComparison.zeroPayCapitalizedPrincipal)}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-secondary/50">
              <p className="text-[11px] text-muted-foreground">Monthly EMI Saved</p>
              <p className="text-sm md:text-base font-bold text-income tabular-nums">
                {fmtLoan(result.studyComparison.emiDifference)}
              </p>
              <p className="text-[10px] text-muted-foreground truncate">
                vs {fmtLoan(result.studyComparison.zeroPayEmi)}/mo
              </p>
            </div>

            <div className="p-3 rounded-xl bg-secondary/50">
              <p className="text-[11px] text-muted-foreground">Total Interest Saved</p>
              <p className="text-sm md:text-base font-bold text-income tabular-nums">
                {fmtLoan(result.studyComparison.interestSavedByStudyPay)}
              </p>
              <p className="text-[10px] text-muted-foreground truncate">
                Over full loan
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Balance Trajectory Chart */}
      {chartData.length > 0 && (
        <div className="glass-card rounded-2xl p-4 md:p-6">
          <h3 className="text-base md:text-lg font-semibold mb-1">
            Principal &amp; Unpaid SI Trajectory
          </h3>
          <p className="text-xs text-muted-foreground mb-4">
            Watch how study-period payments prevent interest capitalization and accelerate payoff
          </p>
          <div className="h-[240px] md:h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="label" tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} />
                <YAxis
                  width={58}
                  tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}
                  tickFormatter={(v: number) => fmtLoan(v, true)}
                />
                <Tooltip
                  formatter={(value: number) => fmtLoan(value)}
                  contentStyle={{
                    backgroundColor: 'hsl(var(--popover))',
                    border: '1px solid hsl(var(--border))',
                    borderRadius: '12px',
                    color: 'hsl(var(--popover-foreground))',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="principal"
                  name="Principal Balance"
                  stroke="hsl(var(--primary))"
                  fill="hsl(var(--primary) / 0.2)"
                  strokeWidth={2.5}
                />
                <Area
                  type="monotone"
                  dataKey="unpaidSI"
                  name="Unpaid Study SI"
                  stroke="hsl(var(--chart-3))"
                  fill="hsl(var(--chart-3) / 0.25)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Amortization Schedule */}
      <div className="glass-card rounded-2xl p-4 md:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="text-base md:text-lg font-semibold">Repayment Schedule</h3>
            <p className="text-xs text-muted-foreground">
              Study-period Simple Interest &amp; amortization breakdown
            </p>
          </div>

          <div className="flex gap-1.5 p-1 bg-secondary rounded-xl self-start">
            {(['yearly', 'monthly'] as const).map((view) => (
              <button
                key={view}
                type="button"
                onClick={() => setScheduleView(view)}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors',
                  scheduleView === view
                    ? 'bg-background shadow-sm text-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {view}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto -mx-2 px-2">
          {scheduleView === 'yearly' ? (
            <table className="w-full text-xs md:text-sm text-left">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="py-2.5 pr-3 font-medium">Year</th>
                  <th className="py-2.5 px-2 font-medium">Phase</th>
                  <th className="py-2.5 px-2 font-medium text-right">Paid</th>
                  <th className="py-2.5 px-2 font-medium text-right">Interest</th>
                  <th className="py-2.5 pl-2 font-medium text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50 tabular-nums">
                {result.yearlySchedule.map((row) => (
                  <tr key={row.yearIndex}>
                    <td className="py-2.5 pr-3 font-medium">Yr {row.yearIndex}</td>
                    <td className="py-2.5 px-2">
                      <span
                        className={cn(
                          'px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize',
                          row.phase === 'study'
                            ? 'bg-chart-3/15 text-chart-3'
                            : row.phase === 'mixed'
                              ? 'bg-chart-4/15 text-chart-4'
                              : 'bg-primary/15 text-primary'
                        )}
                      >
                        {row.phase}
                      </span>
                    </td>
                    <td className="py-2.5 px-2 text-right">{fmtLoan(row.totalPaid)}</td>
                    <td className="py-2.5 px-2 text-right text-expense">{fmtLoan(row.interestAccrued)}</td>
                    <td className="py-2.5 pl-2 text-right font-semibold">{fmtLoan(row.endingBalance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="space-y-3">
              <table className="w-full text-xs md:text-sm text-left">
                <thead>
                  <tr className="border-b border-border text-muted-foreground">
                    <th className="py-2.5 pr-2 font-medium">Mo</th>
                    <th className="py-2.5 px-2 font-medium">Phase</th>
                    <th className="py-2.5 px-2 font-medium text-right">Paid</th>
                    <th className="py-2.5 px-2 font-medium text-right">SI / Int</th>
                    <th className="py-2.5 px-2 font-medium text-right">To Principal</th>
                    <th className="py-2.5 pl-2 font-medium text-right">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50 tabular-nums">
                  {visibleMonthlyRows.map((row) => (
                    <tr key={row.monthIndex}>
                      <td className="py-2 pr-2 font-medium">M{row.monthIndex}</td>
                      <td className="py-2 px-2 capitalize text-[11px] text-muted-foreground">{row.phase}</td>
                      <td className="py-2 px-2 text-right">{fmtLoan(row.payment)}</td>
                      <td className="py-2 px-2 text-right text-expense">{fmtLoan(row.interestAccrued)}</td>
                      <td className="py-2 px-2 text-right text-income">{fmtLoan(row.paidTowardPrincipal)}</td>
                      <td className="py-2 pl-2 text-right font-semibold">{fmtLoan(row.totalBalance)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {result.schedule.length > 24 && (
                <button
                  type="button"
                  onClick={() => setShowAllMonths(!showAllMonths)}
                  className="btn-secondary w-full py-2 text-xs flex items-center justify-center gap-1.5"
                >
                  {showAllMonths ? (
                    <>
                      <ChevronUp className="w-4 h-4" />
                      Show First 24 Months
                    </>
                  ) : (
                    <>
                      <ChevronDown className="w-4 h-4" />
                      Show All {result.schedule.length} Months
                    </>
                  )}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
