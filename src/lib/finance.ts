import { addMonths, addWeeks, addYears, format, getDaysInMonth } from 'date-fns';
import { BudgetSettings, RecurringFrequency, RecurringRule, Transaction } from '@/lib/db';
import { Category, ExpenseEssentiality, getCategoryById } from '@/lib/categories';
import { CurrencyCode, formatCurrency, getCurrentMonthKey, parseDateKey, parseMonthKey } from '@/lib/format';

export interface OverallStats {
  totalIncome: number;
  totalExpense: number;
  netBalance: number;
  savingsPercentage: number;
  transactionCount: number;
  activeMonthsCount: number;
  avgMonthlyIncome: number;
  avgMonthlyExpense: number;
}

export function computeOverallStats(allTransactions: Transaction[]): OverallStats {
  const totalIncome = allTransactions
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);
  const totalExpense = allTransactions
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);
  const netBalance = totalIncome - totalExpense;
  const savingsPercentage = totalIncome > 0 ? ((totalIncome - totalExpense) / totalIncome) * 100 : 0;

  const months = new Set(allTransactions.map((t) => t.month));
  const activeMonthsCount = months.size;

  return {
    totalIncome,
    totalExpense,
    netBalance,
    savingsPercentage,
    transactionCount: allTransactions.length,
    activeMonthsCount,
    avgMonthlyIncome: activeMonthsCount > 0 ? totalIncome / activeMonthsCount : 0,
    avgMonthlyExpense: activeMonthsCount > 0 ? totalExpense / activeMonthsCount : 0,
  };
}

export interface ReductionOpportunity {
  categoryId: string;
  categoryName: string;
  color: string;
  essentiality: ExpenseEssentiality;
  currentSpend: number;
  prevSpend: number;
  deltaPct: number | null;
  count: number;
  avgTicket: number;
  sharePct: number;
  reason: 'over-budget' | 'spike' | 'discretionary' | 'frequent-small' | 'high-share';
  reasonLabel: string;
  monthlySavings: number;
  annualSavings: number;
  tip: string;
}

export interface ExpenseReductionAnalysis {
  totalExpense: number;
  essentialTotal: number;
  flexibleTotal: number;
  discretionaryTotal: number;
  reducibleTotal: number;
  essentialPct: number;
  flexiblePct: number;
  discretionaryPct: number;
  potentialMonthlySavings: number;
  potentialAnnualSavings: number;
  projectedSavingsRate: number;
  opportunities: ReductionOpportunity[];
}

export function analyzeExpenseReduction(
  transactions: Transaction[],
  prevMonthTransactions: Transaction[],
  budgetSettings: BudgetSettings,
  allCategories: Category[],
  cutTargetPct: number = 20
): ExpenseReductionAnalysis {
  const expenses = transactions.filter((t) => t.type === 'expense');
  const totalIncome = transactions
    .filter((t) => t.type === 'income')
    .reduce((s, t) => s + t.amount, 0);
  const totalExpense = expenses.reduce((s, t) => s + t.amount, 0);

  const prevByCat: Record<string, number> = {};
  prevMonthTransactions
    .filter((t) => t.type === 'expense')
    .forEach((t) => {
      prevByCat[t.category] = (prevByCat[t.category] ?? 0) + t.amount;
    });

  const byCat: Record<string, { total: number; count: number }> = {};
  let essentialTotal = 0;
  let flexibleTotal = 0;
  let discretionaryTotal = 0;

  for (const tx of expenses) {
    if (!byCat[tx.category]) {
      byCat[tx.category] = { total: 0, count: 0 };
    }
    byCat[tx.category].total += tx.amount;
    byCat[tx.category].count++;

    const cat = getCategoryById(tx.category, allCategories);
    const ess: ExpenseEssentiality = cat?.essentiality ?? 'flexible';
    if (ess === 'essential') essentialTotal += tx.amount;
    else if (ess === 'discretionary') discretionaryTotal += tx.amount;
    else flexibleTotal += tx.amount;
  }

  const reducibleTotal = flexibleTotal + discretionaryTotal;
  const safeCutRatio = Math.min(0.8, Math.max(0.05, cutTargetPct / 100));

  const opportunities: ReductionOpportunity[] = Object.entries(byCat)
    .map(([categoryId, data]) => {
      const cat = getCategoryById(categoryId, allCategories);
      const categoryName = cat?.name ?? categoryId;
      const color = cat?.color ?? 'hsl(var(--muted-foreground))';
      const essentiality: ExpenseEssentiality = cat?.essentiality ?? 'flexible';
      const prevSpend = prevByCat[categoryId] ?? 0;
      const deltaPct = prevSpend > 0 ? ((data.total - prevSpend) / prevSpend) * 100 : null;
      const avgTicket = data.count > 0 ? data.total / data.count : data.total;
      const sharePct = totalExpense > 0 ? (data.total / totalExpense) * 100 : 0;
      const catBudget = budgetSettings.categoryLimits[categoryId] ?? 0;

      let reason: ReductionOpportunity['reason'] = 'high-share';
      let reasonLabel = `${sharePct.toFixed(0)}% of spend`;
      let monthlySavings =
        essentiality === 'essential'
          ? data.total * (safeCutRatio * 0.4)
          : data.total * safeCutRatio;
      let tip = `Trim ${categoryName} by ${cutTargetPct}% to free up monthly cash.`;

      if (catBudget > 0 && data.total > catBudget) {
        reason = 'over-budget';
        const overage = data.total - catBudget;
        reasonLabel = 'Over budget';
        monthlySavings = Math.max(overage, data.total * safeCutRatio);
        tip = `Exceeded your ${categoryName} cap — bring this back inside budget first.`;
      } else if (deltaPct !== null && deltaPct >= 20) {
        reason = 'spike';
        reasonLabel = `+${deltaPct.toFixed(0)}% vs last mo`;
        monthlySavings = Math.max(data.total - prevSpend, data.total * safeCutRatio);
        tip = `Jumped ${deltaPct.toFixed(0)}% over last month; reverting to last month's level saves immediately.`;
      } else if (essentiality === 'discretionary') {
        reason = 'discretionary';
        reasonLabel = 'Discretionary';
        monthlySavings = data.total * safeCutRatio;
        tip = `Non-essential category (${sharePct.toFixed(0)}% of spend) — easy target to pause or cap.`;
      } else if (data.count >= 4 && essentiality !== 'essential') {
        reason = 'frequent-small';
        reasonLabel = `${data.count} frequent entries`;
        monthlySavings = Math.max(avgTicket, data.total * safeCutRatio);
        tip = `${data.count} repeated transactions (~${Math.round(avgTicket)} avg). Cutting 1–2 repeats/mo adds up fast.`;
      } else if (essentiality === 'essential') {
        reason = 'high-share';
        reasonLabel = 'Essential (Fixed)';
        tip = `Core living cost — optimize plans/subscriptions or bulk-buy rather than hard cuts.`;
      }

      return {
        categoryId,
        categoryName,
        color,
        essentiality,
        currentSpend: data.total,
        prevSpend,
        deltaPct,
        count: data.count,
        avgTicket,
        sharePct,
        reason,
        reasonLabel,
        monthlySavings,
        annualSavings: monthlySavings * 12,
        tip,
      };
    })
    .sort((a, b) => {
      // Prioritize reducible / spiked / over-budget items over fixed essentials
      const priorityScore = (item: ReductionOpportunity) => {
        let bonus = item.essentiality === 'discretionary' ? 1.4 : item.essentiality === 'flexible' ? 1.15 : 0.4;
        if (item.reason === 'over-budget' || item.reason === 'spike') bonus += 0.5;
        return item.monthlySavings * bonus;
      };
      return priorityScore(b) - priorityScore(a);
    });

  const topReducible = opportunities.filter(
    (o) => o.essentiality !== 'essential' || o.reason === 'over-budget' || o.reason === 'spike'
  );
  const potentialMonthlySavings =
    topReducible.length > 0
      ? topReducible.slice(0, 3).reduce((sum, o) => sum + o.monthlySavings, 0)
      : opportunities.slice(0, 2).reduce((sum, o) => sum + o.monthlySavings, 0);
  const cappedSavings = Math.min(totalExpense, potentialMonthlySavings);
  const projectedSavingsRate =
    totalIncome > 0 ? ((totalIncome - (totalExpense - cappedSavings)) / totalIncome) * 100 : 0;

  return {
    totalExpense,
    essentialTotal,
    flexibleTotal,
    discretionaryTotal,
    reducibleTotal,
    essentialPct: totalExpense > 0 ? (essentialTotal / totalExpense) * 100 : 0,
    flexiblePct: totalExpense > 0 ? (flexibleTotal / totalExpense) * 100 : 0,
    discretionaryPct: totalExpense > 0 ? (discretionaryTotal / totalExpense) * 100 : 0,
    potentialMonthlySavings: cappedSavings,
    potentialAnnualSavings: cappedSavings * 12,
    projectedSavingsRate,
    opportunities,
  };
}

export interface MonthlyStats {
  totalIncome: number;
  totalExpense: number;
  balance: number;
  savingsPercentage: number;
  transactionCount: number;
  categoryBreakdown: Record<string, { total: number; count: number }>;
  paymentMethodBreakdown: Record<string, { total: number; count: number }>;
  highestExpenseCategory: string | null;
  lowestExpenseCategory: string | null;
  dailyAverageExpense: number;
  projectedMonthSpend: number | null;
  daysLeftInMonth: number;
  incomeDeltaPct: number | null;
  expenseDeltaPct: number | null;
}

function calcDeltaPct(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return ((current - previous) / previous) * 100;
}

export function computeMonthlyStats(
  transactions: Transaction[],
  prevMonthTransactions: Transaction[] = [],
  selectedMonth: string = getCurrentMonthKey(),
  now: Date = new Date()
): MonthlyStats {
  const income = transactions.filter((t) => t.type === 'income');
  const expenses = transactions.filter((t) => t.type === 'expense');

  const totalIncome = income.reduce((sum, t) => sum + t.amount, 0);
  const totalExpense = expenses.reduce((sum, t) => sum + t.amount, 0);
  const balance = totalIncome - totalExpense;
  const savingsPercentage = totalIncome > 0 ? ((totalIncome - totalExpense) / totalIncome) * 100 : 0;

  const prevIncome = prevMonthTransactions
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);
  const prevExpense = prevMonthTransactions
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);

  const categoryBreakdown: Record<string, { total: number; count: number }> = {};
  const paymentMethodBreakdown: Record<string, { total: number; count: number }> = {};

  expenses.forEach((t) => {
    if (!categoryBreakdown[t.category]) {
      categoryBreakdown[t.category] = { total: 0, count: 0 };
    }
    categoryBreakdown[t.category].total += t.amount;
    categoryBreakdown[t.category].count++;

    const method = t.paymentMethod ?? 'upi';
    if (!paymentMethodBreakdown[method]) {
      paymentMethodBreakdown[method] = { total: 0, count: 0 };
    }
    paymentMethodBreakdown[method].total += t.amount;
    paymentMethodBreakdown[method].count++;
  });

  const sortedCategories = Object.entries(categoryBreakdown).sort((a, b) => b[1].total - a[1].total);
  const highestExpenseCategory = sortedCategories[0]?.[0] || null;
  const lowestExpenseCategory =
    sortedCategories.length > 1 ? sortedCategories[sortedCategories.length - 1][0] : null;

  const monthDate = parseMonthKey(selectedMonth);
  const totalDaysInMonth = getDaysInMonth(monthDate);
  const currentMonthKey = getCurrentMonthKey(now);
  const isCurrentMonth = selectedMonth === currentMonthKey;
  const elapsedDays = isCurrentMonth ? Math.max(1, now.getDate()) : totalDaysInMonth;
  const daysLeftInMonth = isCurrentMonth ? Math.max(0, totalDaysInMonth - now.getDate()) : 0;

  const dailyAverageExpense = totalExpense > 0 ? totalExpense / elapsedDays : 0;
  const projectedMonthSpend = isCurrentMonth && totalExpense > 0 ? dailyAverageExpense * totalDaysInMonth : null;

  return {
    totalIncome,
    totalExpense,
    balance,
    savingsPercentage,
    transactionCount: transactions.length,
    categoryBreakdown,
    paymentMethodBreakdown,
    highestExpenseCategory,
    lowestExpenseCategory,
    dailyAverageExpense,
    projectedMonthSpend,
    daysLeftInMonth,
    incomeDeltaPct: calcDeltaPct(totalIncome, prevIncome),
    expenseDeltaPct: calcDeltaPct(totalExpense, prevExpense),
  };
}

export interface InsightItem {
  id: string;
  tone: 'positive' | 'warning' | 'info';
  message: string;
}

export function generateInsights(
  stats: MonthlyStats,
  budgetSettings: BudgetSettings,
  allCategories: Category[],
  currency: CurrencyCode,
  hideBalances = false
): InsightItem[] {
  const items: InsightItem[] = [];

  if (stats.highestExpenseCategory && stats.totalExpense > 0) {
    const cat = getCategoryById(stats.highestExpenseCategory, allCategories);
    const amount = stats.categoryBreakdown[stats.highestExpenseCategory]?.total ?? 0;
    const sharePct = Math.round((amount / stats.totalExpense) * 100);
    items.push({
      id: 'top-category',
      tone: 'info',
      message: `${cat?.name || stats.highestExpenseCategory} leads your spending at ${formatCurrency(amount, currency, { hide: hideBalances })} (${sharePct}% of expenses).`,
    });
  }

  if (budgetSettings.monthlyLimit > 0 && stats.totalExpense > 0) {
    const usedPct = (stats.totalExpense / budgetSettings.monthlyLimit) * 100;
    if (usedPct >= 100) {
      const over = stats.totalExpense - budgetSettings.monthlyLimit;
      items.push({
        id: 'budget-over',
        tone: 'warning',
        message: `Monthly budget exceeded by ${formatCurrency(over, currency, { hide: hideBalances })} (${usedPct.toFixed(0)}% used).`,
      });
    } else if (usedPct >= 80) {
      const remaining = budgetSettings.monthlyLimit - stats.totalExpense;
      const dailySafe = stats.daysLeftInMonth > 0 ? remaining / stats.daysLeftInMonth : remaining;
      items.push({
        id: 'budget-pace',
        tone: 'warning',
        message: `You've used ${usedPct.toFixed(0)}% of your monthly budget. Safe daily pace: ${formatCurrency(dailySafe, currency, { hide: hideBalances })}.`,
      });
    } else {
      const remaining = budgetSettings.monthlyLimit - stats.totalExpense;
      items.push({
        id: 'budget-healthy',
        tone: 'positive',
        message: `${formatCurrency(remaining, currency, { hide: hideBalances })} left in your monthly budget (${(100 - usedPct).toFixed(0)}% remaining).`,
      });
    }
  }

  // Category budget warnings
  const categoryAlerts = Object.entries(budgetSettings.categoryLimits)
    .filter(([, limit]) => limit > 0)
    .map(([catId, limit]) => {
      const spent = stats.categoryBreakdown[catId]?.total ?? 0;
      const pct = (spent / limit) * 100;
      return { catId, limit, spent, pct };
    })
    .filter((entry) => entry.pct >= 85)
    .sort((a, b) => b.pct - a.pct);

  if (categoryAlerts.length > 0) {
    const topAlert = categoryAlerts[0];
    const catName = getCategoryById(topAlert.catId, allCategories)?.name ?? topAlert.catId;
    items.push({
      id: `cat-budget-${topAlert.catId}`,
      tone: 'warning',
      message: `${catName} is at ${topAlert.pct.toFixed(0)}% of its ${formatCurrency(topAlert.limit, currency, { hide: hideBalances })} limit.`,
    });
  }

  if (stats.totalIncome > 0) {
    if (stats.balance < 0) {
      items.push({
        id: 'overspend',
        tone: 'warning',
        message: `Expenses exceed income by ${formatCurrency(Math.abs(stats.balance), currency, { hide: hideBalances })} this month.`,
      });
    } else if (stats.savingsPercentage >= 30) {
      items.push({
        id: 'savings-high',
        tone: 'positive',
        message: `Strong savings rate of ${stats.savingsPercentage.toFixed(0)}% (${formatCurrency(stats.balance, currency, { hide: hideBalances })} saved).`,
      });
    } else if (stats.savingsPercentage < 15) {
      items.push({
        id: 'savings-low',
        tone: 'warning',
        message: `Savings rate is ${stats.savingsPercentage.toFixed(0)}% — trimming top categories could boost your buffer.`,
      });
    }
  }

  if (stats.expenseDeltaPct !== null && Math.abs(stats.expenseDeltaPct) >= 5) {
    const direction = stats.expenseDeltaPct > 0 ? 'higher' : 'lower';
    items.push({
      id: 'mom-expense',
      tone: stats.expenseDeltaPct > 0 ? 'warning' : 'positive',
      message: `Spending is ${Math.abs(stats.expenseDeltaPct).toFixed(0)}% ${direction} than last month.`,
    });
  }

  return items;
}

export function advanceNextDueDate(dateStr: string, frequency: RecurringFrequency): string {
  const base = parseDateKey(dateStr);
  let next: Date;
  switch (frequency) {
    case 'weekly':
      next = addWeeks(base, 1);
      break;
    case 'monthly':
      next = addMonths(base, 1);
      break;
    case 'yearly':
      next = addYears(base, 1);
      break;
  }
  return format(next, 'yyyy-MM-dd');
}

export function computeDueRecurring(rules: RecurringRule[], todayStr: string): RecurringRule[] {
  return rules
    .filter((rule) => rule.active && rule.nextDueDate <= todayStr)
    .sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate));
}
