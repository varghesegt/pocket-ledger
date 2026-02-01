import { TrendingUp, TrendingDown, Wallet, PiggyBank } from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import { cn } from '@/lib/utils';

export function StatsGrid() {
  const { stats, loading } = useApp();

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const statCards = [
    {
      title: 'Total Income',
      value: stats.totalIncome,
      icon: TrendingUp,
      gradient: 'income-gradient',
      iconColor: 'text-income',
      valueColor: 'text-income',
    },
    {
      title: 'Total Expense',
      value: stats.totalExpense,
      icon: TrendingDown,
      gradient: 'expense-gradient',
      iconColor: 'text-expense',
      valueColor: 'text-expense',
    },
    {
      title: 'Balance',
      value: stats.balance,
      icon: Wallet,
      gradient: 'profit-gradient',
      iconColor: stats.balance >= 0 ? 'text-income' : 'text-expense',
      valueColor: stats.balance >= 0 ? 'text-income' : 'text-expense',
    },
    {
      title: 'Savings Rate',
      value: stats.savingsPercentage,
      icon: PiggyBank,
      gradient: 'savings-gradient',
      iconColor: 'text-chart-5',
      valueColor: stats.savingsPercentage >= 20 ? 'text-income' : 'text-expense',
      isPercentage: true,
    },
  ];

  if (loading) {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="stat-card animate-pulse">
            <div className="h-4 w-20 bg-muted rounded mb-3" />
            <div className="h-8 w-24 bg-muted rounded" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {statCards.map((card, index) => (
        <div
          key={card.title}
          className={cn(
            'stat-card opacity-0 animate-fade-in',
            card.gradient
          )}
          style={{ animationDelay: `${index * 100}ms` }}
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm text-muted-foreground font-medium">{card.title}</span>
            <card.icon className={cn('w-5 h-5', card.iconColor)} />
          </div>
          <p className={cn('text-2xl lg:text-3xl font-bold tracking-tight', card.valueColor)}>
            {card.isPercentage
              ? `${card.value.toFixed(1)}%`
              : formatCurrency(card.value)}
          </p>
        </div>
      ))}
    </div>
  );
}
