import { Link } from 'react-router-dom';
import { Target, Repeat, Check, SkipForward, ArrowRight, GraduationCap, Layers } from 'lucide-react';
import { toast } from 'sonner';
import { StatsGrid } from '@/components/dashboard/StatsGrid';
import { CategoryChart } from '@/components/dashboard/CategoryChart';
import { InsightsPanel } from '@/components/dashboard/InsightsPanel';
import { ExpenseReductionPanel } from '@/components/dashboard/ExpenseReductionPanel';
import { TransactionList } from '@/components/transactions/TransactionList';
import { MonthSelector } from '@/components/common/MonthSelector';
import { useApp } from '@/contexts/AppContext';
import { getCategoryById } from '@/lib/categories';
import { cn } from '@/lib/utils';

export default function Dashboard() {
  const {
    stats,
    overallStats,
    budgetSettings,
    formatMoney,
    dueRecurring,
    logDueRecurring,
    allCategories,
  } = useApp();

  const hasBudget = budgetSettings.monthlyLimit > 0;
  const budgetPct = hasBudget
    ? Math.min(100, (stats.totalExpense / budgetSettings.monthlyLimit) * 100)
    : 0;
  const rawPct = hasBudget ? (stats.totalExpense / budgetSettings.monthlyLimit) * 100 : 0;
  const budgetRemaining = budgetSettings.monthlyLimit - stats.totalExpense;

  const handleLogDue = async (rule: (typeof dueRecurring)[number], skip = false) => {
    await logDueRecurring(rule, skip);
    toast.success(skip ? 'Skipped scheduled entry' : 'Recurring transaction logged');
  };

  return (
    <div className="space-y-5 md:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold">Dashboard</h1>
          <p className="text-xs md:text-sm text-muted-foreground">Your personal cashflow at a glance</p>
        </div>
        <MonthSelector />
      </div>

      {/* Due Recurring Banner */}
      {dueRecurring.length > 0 && (
        <div className="glass-card rounded-2xl p-4 border-primary/30 bg-primary/5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Repeat className="w-4 h-4 text-primary" />
              <span className="text-sm font-semibold">
                {dueRecurring.length} Recurring {dueRecurring.length === 1 ? 'Entry' : 'Entries'} Due
              </span>
            </div>
            <Link to="/budgets" className="text-xs text-primary hover:underline font-medium">
              Manage
            </Link>
          </div>
          <div className="space-y-2">
            {dueRecurring.slice(0, 3).map((rule) => {
              const cat = getCategoryById(rule.category, allCategories);
              return (
                <div
                  key={rule.id}
                  className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-background/70 border border-border/50"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">
                      {rule.note || cat?.name || rule.category}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Due {rule.nextDueDate} • {formatMoney(rule.amount)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleLogDue(rule, true)}
                      className="p-2 rounded-lg bg-secondary hover:bg-secondary/80 text-muted-foreground"
                      title="Skip this occurrence"
                      aria-label="Skip recurring entry"
                    >
                      <SkipForward className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleLogDue(rule, false)}
                      className="px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-semibold flex items-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Log
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* All-Time Total Overview */}
      <div className="glass-card rounded-2xl p-4 md:p-5 bg-gradient-to-br from-emerald-50/80 via-white to-sky-50/70 border-emerald-200/80">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-primary" />
            <span className="text-xs md:text-sm font-semibold text-foreground">
              All-Time Totals ({overallStats.activeMonthsCount}{' '}
              {overallStats.activeMonthsCount === 1 ? 'month' : 'months'})
            </span>
          </div>
          <Link to="/transactions" className="text-xs font-medium text-primary hover:underline">
            Full ledger
          </Link>
        </div>

        <div className="grid grid-cols-3 gap-2.5 md:gap-4">
          <div className="p-3 rounded-xl bg-white/90 border border-border/70">
            <p className="text-[11px] text-muted-foreground">Total Income</p>
            <p className="text-sm sm:text-base md:text-lg font-bold text-income tabular-nums truncate">
              {formatMoney(overallStats.totalIncome)}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-white/90 border border-border/70">
            <p className="text-[11px] text-muted-foreground">Total Expense</p>
            <p className="text-sm sm:text-base md:text-lg font-bold text-expense tabular-nums truncate">
              {formatMoney(overallStats.totalExpense)}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-white/90 border border-border/70">
            <p className="text-[11px] text-muted-foreground">Total Net</p>
            <p
              className={cn(
                'text-sm sm:text-base md:text-lg font-bold tabular-nums truncate',
                overallStats.netBalance >= 0 ? 'text-income' : 'text-expense'
              )}
            >
              {formatMoney(overallStats.netBalance)}
            </p>
          </div>
        </div>
      </div>

      {/* Selected Month Stats Grid */}
      <StatsGrid />

      {/* Monthly Budget Bar */}
      <div className="glass-card rounded-2xl p-4 md:p-5">
        <div className="flex items-center justify-between gap-3 mb-2.5">
          <div className="flex items-center gap-2">
            <Target className="w-4 h-4 text-primary" />
            <h3 className="text-sm md:text-base font-semibold">Monthly Budget</h3>
          </div>
          <Link
            to="/budgets"
            className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
          >
            {hasBudget ? 'Edit budgets' : 'Set budget'}
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {hasBudget ? (
          <div className="space-y-2">
            <div className="flex items-baseline justify-between text-xs md:text-sm">
              <span className="text-muted-foreground tabular-nums">
                <strong className="text-foreground">{formatMoney(stats.totalExpense)}</strong> spent of{' '}
                {formatMoney(budgetSettings.monthlyLimit)}
              </span>
              <span
                className={cn(
                  'font-semibold tabular-nums',
                  budgetRemaining < 0
                    ? 'text-expense'
                    : rawPct >= 80
                      ? 'text-chart-3'
                      : 'text-income'
                )}
              >
                {budgetRemaining >= 0
                  ? `${formatMoney(budgetRemaining)} left`
                  : `${formatMoney(Math.abs(budgetRemaining))} over`}
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-secondary overflow-hidden">
              <div
                className={cn(
                  'h-full rounded-full transition-all duration-300',
                  rawPct >= 100
                    ? 'bg-expense'
                    : rawPct >= 80
                      ? 'bg-chart-3'
                      : 'bg-primary'
                )}
                style={{ width: `${budgetPct}%` }}
              />
            </div>
          </div>
        ) : (
          <p className="text-xs md:text-sm text-muted-foreground">
            Set a monthly spending limit and category caps to track your pace automatically.
          </p>
        )}
      </div>

      {/* Education Loan Planner Quick Access */}
      <Link
        to="/loan-calculator"
        className="glass-card rounded-2xl p-4 flex items-center justify-between gap-3 hover:border-primary/40 transition-colors"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-primary/15 flex items-center justify-center flex-shrink-0">
            <GraduationCap className="w-5 h-5 text-primary" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold truncate">Education Loan Planner</p>
            <p className="text-xs text-muted-foreground truncate">
              Simulate study-period SI, principal drop, salary % &amp; multi-currency EMI
            </p>
          </div>
        </div>
        <ArrowRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
      </Link>

      {/* Charts and Insights */}
      <div className="grid md:grid-cols-2 gap-4 md:gap-6">
        <CategoryChart />
        <InsightsPanel />
      </div>

      {/* Where to Reduce Expenses */}
      <ExpenseReductionPanel maxItems={4} />

      {/* Recent Transactions */}
      <div className="glass-card rounded-2xl p-4 md:p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base md:text-lg font-semibold">Recent Transactions</h3>
          <Link
            to="/transactions"
            className="text-xs md:text-sm text-primary hover:underline font-medium"
          >
            View all
          </Link>
        </div>
        <TransactionList limit={5} />
      </div>
    </div>
  );
}
