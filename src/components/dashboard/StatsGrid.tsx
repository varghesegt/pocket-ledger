import { format } from 'date-fns';
import { TrendingUp, TrendingDown, Wallet, PiggyBank } from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import { parseMonthKey } from '@/lib/format';
import { cn } from '@/lib/utils';

export function StatsGrid() {
  const { stats, selectedMonth, loading, formatMoney } = useApp();
  const monthLabel = format(parseMonthKey(selectedMonth), 'MMM yyyy');

  const formatDelta = (delta: number | null) => {
    if (delta === null || !Number.isFinite(delta)) return null;
    const rounded = Math.round(delta);
    if (rounded === 0) return 'Same as last mo';
    return `${rounded > 0 ? '+' : ''}${rounded}% vs last mo`;
  };

  const statCards = [
    {
      title: `${monthLabel} Income`,
      value: formatMoney(stats.totalIncome),
      subtext: formatDelta(stats.incomeDeltaPct),
      icon: TrendingUp,
      gradient: 'income-gradient',
      iconColor: 'text-income',
      valueColor: 'text-income',
    },
    {
      title: `${monthLabel} Expense`,
      value: formatMoney(stats.totalExpense),
      subtext: formatDelta(stats.expenseDeltaPct),
      icon: TrendingDown,
      gradient: 'expense-gradient',
      iconColor: 'text-expense',
      valueColor: 'text-expense',
    },
    {
      title: `${monthLabel} Net`,
      value: formatMoney(stats.balance),
      subtext: `${stats.transactionCount} ${stats.transactionCount === 1 ? 'entry' : 'entries'}`,
      icon: Wallet,
      gradient: 'profit-gradient',
      iconColor: stats.balance >= 0 ? 'text-income' : 'text-expense',
      valueColor: stats.balance >= 0 ? 'text-income' : 'text-expense',
    },
    {
      title: 'Savings Rate',
      value: stats.totalIncome > 0 ? `${stats.savingsPercentage.toFixed(1)}%` : '—',
      subtext:
        stats.dailyAverageExpense > 0
          ? `${formatMoney(stats.dailyAverageExpense)}/day avg`
          : 'No spend yet',
      icon: PiggyBank,
      gradient: 'savings-gradient',
      iconColor: 'text-chart-5',
      valueColor:
        stats.totalIncome <= 0
          ? 'text-muted-foreground'
          : stats.savingsPercentage >= 20
            ? 'text-income'
            : 'text-expense',
    },
  ];

  if (loading) {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="stat-card animate-pulse">
            <div className="h-4 w-20 bg-muted rounded mb-3" />
            <div className="h-7 w-24 bg-muted rounded mb-2" />
            <div className="h-3 w-16 bg-muted rounded" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
      {statCards.map((card) => (
        <div key={card.title} className={cn('stat-card', card.gradient)}>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs md:text-sm text-muted-foreground font-medium">
              {card.title}
            </span>
            <card.icon className={cn('w-4 h-4 md:w-5 md:h-5 flex-shrink-0', card.iconColor)} />
          </div>
          <p
            className={cn(
              'text-xl sm:text-2xl lg:text-3xl font-bold tracking-tight tabular-nums truncate',
              card.valueColor
            )}
          >
            {card.value}
          </p>
          {card.subtext && (
            <p className="text-[11px] md:text-xs text-muted-foreground mt-1 truncate">
              {card.subtext}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}
