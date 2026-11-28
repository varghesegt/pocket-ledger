import { useMemo, useState } from 'react';
import { Scissors, TrendingDown, Sparkles, AlertCircle } from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import { analyzeExpenseReduction } from '@/lib/finance';
import { cn } from '@/lib/utils';

interface ExpenseReductionPanelProps {
  maxItems?: number;
  scope?: 'month' | 'all';
}

export function ExpenseReductionPanel({
  maxItems = 4,
  scope = 'month',
}: ExpenseReductionPanelProps) {
  const {
    transactions,
    prevMonthTransactions,
    allTransactions,
    budgetSettings,
    allCategories,
    formatMoney,
    loading,
  } = useApp();

  const [cutPct, setCutPct] = useState<number>(20);

  const analysis = useMemo(() => {
    const source = scope === 'all' ? allTransactions : transactions;
    const prevSource = scope === 'all' ? [] : prevMonthTransactions;
    return analyzeExpenseReduction(source, prevSource, budgetSettings, allCategories, cutPct);
  }, [scope, allTransactions, transactions, prevMonthTransactions, budgetSettings, allCategories, cutPct]);

  if (loading) {
    return (
      <div className="glass-card rounded-2xl p-5 space-y-3 animate-pulse">
        <div className="h-5 w-48 bg-muted rounded" />
        <div className="h-3 w-full bg-muted rounded-full" />
        <div className="h-20 w-full bg-muted rounded-xl" />
      </div>
    );
  }

  if (analysis.totalExpense <= 0) {
    return (
      <div className="glass-card rounded-2xl p-5">
        <div className="flex items-center gap-2 mb-2">
          <Scissors className="w-4 h-4 text-primary" />
          <h3 className="text-base font-semibold">Where to Reduce Expenses</h3>
        </div>
        <p className="text-xs md:text-sm text-muted-foreground">
          Log expenses for this period to see your Essential vs Discretionary breakdown and ranked savings opportunities.
        </p>
      </div>
    );
  }

  const badgeTone: Record<string, string> = {
    'over-budget': 'bg-rose-100 text-rose-700',
    spike: 'bg-amber-100 text-amber-800',
    discretionary: 'bg-violet-100 text-violet-700',
    'frequent-small': 'bg-sky-100 text-sky-700',
    'high-share': 'bg-slate-100 text-slate-700',
  };

  return (
    <div className="glass-card rounded-2xl p-4 md:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Scissors className="w-4 h-4 text-primary" />
            <h3 className="text-base md:text-lg font-semibold">Where to Reduce Expenses</h3>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            Essential vs reducible spend and top categories to trim
          </p>
        </div>

        {/* Target Cut Simulator */}
        <div className="flex items-center gap-1 p-1 bg-secondary rounded-xl self-start">
          {[10, 20, 30].map((pct) => (
            <button
              key={pct}
              type="button"
              onClick={() => setCutPct(pct)}
              className={cn(
                'px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors',
                cutPct === pct
                  ? 'bg-white text-primary shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              -{pct}%
            </button>
          ))}
        </div>
      </div>

      {/* Essential vs Flexible vs Discretionary Bar */}
      <div className="space-y-2">
        <div className="h-3 w-full rounded-full bg-secondary overflow-hidden flex">
          {analysis.essentialPct > 0 && (
            <div
              className="h-full bg-sky-500 transition-all duration-300"
              style={{ width: `${analysis.essentialPct}%` }}
              title="Essential"
            />
          )}
          {analysis.flexiblePct > 0 && (
            <div
              className="h-full bg-amber-500 transition-all duration-300"
              style={{ width: `${analysis.flexiblePct}%` }}
              title="Flexible"
            />
          )}
          {analysis.discretionaryPct > 0 && (
            <div
              className="h-full bg-rose-500 transition-all duration-300"
              style={{ width: `${analysis.discretionaryPct}%` }}
              title="Discretionary"
            />
          )}
        </div>

        <div className="grid grid-cols-3 gap-2 text-[11px] md:text-xs">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-sky-500 flex-shrink-0" />
            <span className="text-muted-foreground truncate">
              Essential ({analysis.essentialPct.toFixed(0)}%)
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 flex-shrink-0" />
            <span className="text-muted-foreground truncate">
              Flexible ({analysis.flexiblePct.toFixed(0)}%)
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 flex-shrink-0" />
            <span className="text-muted-foreground truncate">
              Discretionary ({analysis.discretionaryPct.toFixed(0)}%)
            </span>
          </div>
        </div>
      </div>

      {/* Savings Impact Banner */}
      <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div className="flex items-start sm:items-center gap-2.5">
          <Sparkles className="w-4 h-4 text-emerald-600 mt-0.5 sm:mt-0 flex-shrink-0" />
          <div className="text-xs md:text-sm">
            <span className="text-slate-700">Cutting top reducible items by {cutPct}% saves </span>
            <strong className="text-emerald-700 tabular-nums">
              {formatMoney(analysis.potentialMonthlySavings)}/mo
            </strong>
            <span className="text-slate-600"> ({formatMoney(analysis.potentialAnnualSavings)}/yr)</span>
          </div>
        </div>
        {analysis.projectedSavingsRate > 0 && (
          <span className="text-xs font-semibold text-emerald-700 bg-white px-2.5 py-1 rounded-lg border border-emerald-200 self-start sm:self-auto whitespace-nowrap">
            New savings rate: {analysis.projectedSavingsRate.toFixed(0)}%
          </span>
        )}
      </div>

      {/* Ranked Opportunities */}
      <div className="space-y-2.5">
        {analysis.opportunities.slice(0, maxItems).map((item) => (
          <div
            key={item.categoryId}
            className="p-3.5 rounded-xl bg-secondary/45 border border-border/70 space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                  style={{ backgroundColor: item.color }}
                />
                <span className="font-semibold text-sm truncate">{item.categoryName}</span>
                <span
                  className={cn(
                    'text-[10px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap',
                    badgeTone[item.reason] ?? 'bg-slate-100 text-slate-700'
                  )}
                >
                  {item.reasonLabel}
                </span>
              </div>
              <span className="text-sm font-bold tabular-nums flex-shrink-0">
                {formatMoney(item.currentSpend)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs">
              <p className="text-muted-foreground flex items-center gap-1.5 min-w-0">
                {item.reason === 'over-budget' || item.reason === 'spike' ? (
                  <AlertCircle className="w-3.5 h-3.5 text-rose-500 flex-shrink-0" />
                ) : (
                  <TrendingDown className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                )}
                <span className="truncate">{item.tip}</span>
              </p>
              <span className="text-emerald-700 font-semibold tabular-nums whitespace-nowrap flex-shrink-0">
                Save {formatMoney(item.monthlySavings)}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
