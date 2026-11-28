import { Lightbulb, TrendingUp, AlertTriangle, Activity } from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import { cn } from '@/lib/utils';

export function InsightsPanel() {
  const { stats, insights, loading, formatMoney } = useApp();

  if (loading) {
    return (
      <div className="glass-card rounded-2xl p-5 md:p-6">
        <div className="h-6 w-32 bg-muted rounded mb-4 animate-pulse" />
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-12 bg-muted rounded-xl animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  const toneStyles = {
    positive: { icon: TrendingUp, iconClass: 'text-income', bgClass: 'bg-income/10' },
    warning: { icon: AlertTriangle, iconClass: 'text-expense', bgClass: 'bg-expense/10' },
    info: { icon: Lightbulb, iconClass: 'text-chart-4', bgClass: 'bg-chart-4/10' },
  } as const;

  return (
    <div className="glass-card rounded-2xl p-5 md:p-6 flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Lightbulb className="w-5 h-5 text-chart-3" />
            <h3 className="text-base md:text-lg font-semibold">Smart Insights</h3>
          </div>
          {stats.projectedMonthSpend !== null && (
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
              <Activity className="w-3.5 h-3.5 text-primary" />
              Est. {formatMoney(stats.projectedMonthSpend)}
            </span>
          )}
        </div>

        {insights.length === 0 ? (
          <div className="p-4 rounded-xl bg-secondary/60 text-sm text-muted-foreground">
            Add a few transactions or set a monthly budget to unlock personalized cashflow insights.
          </div>
        ) : (
          <div className="space-y-2.5">
            {insights.slice(0, 4).map((item) => {
              const style = toneStyles[item.tone];
              const Icon = style.icon;
              return (
                <div
                  key={item.id}
                  className={cn(
                    'flex items-start gap-3 p-3 rounded-xl transition-colors',
                    style.bgClass
                  )}
                >
                  <Icon className={cn('w-4 h-4 mt-0.5 flex-shrink-0', style.iconClass)} />
                  <p className="text-sm leading-relaxed">{item.message}</p>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {stats.dailyAverageExpense > 0 && (
        <div className="mt-4 pt-3 border-t border-border/60 flex items-center justify-between text-xs text-muted-foreground">
          <span>Daily average spend</span>
          <span className="font-semibold text-foreground tabular-nums">
            {formatMoney(stats.dailyAverageExpense)} / day
          </span>
        </div>
      )}
    </div>
  );
}
