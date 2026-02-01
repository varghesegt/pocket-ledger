import { useMemo } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, Legend } from 'recharts';
import { format, parse, subMonths } from 'date-fns';
import { useApp } from '@/contexts/AppContext';
import { MonthSelector } from '@/components/common/MonthSelector';
import { getCategoryById } from '@/lib/categories';
import { TrendingUp, TrendingDown, Target, Award } from 'lucide-react';
import { cn } from '@/lib/utils';

export default function Analytics() {
  const { allTransactions, stats, selectedMonth } = useApp();

  // Get last 6 months data
  const monthlyData = useMemo(() => {
    const currentDate = parse(selectedMonth, 'yyyy-MM', new Date());
    const months: { month: string; income: number; expense: number; balance: number }[] = [];

    for (let i = 5; i >= 0; i--) {
      const date = subMonths(currentDate, i);
      const monthKey = format(date, 'yyyy-MM');
      const monthLabel = format(date, 'MMM');

      const monthTransactions = allTransactions.filter((t) => t.month === monthKey);
      const income = monthTransactions.filter((t) => t.type === 'income').reduce((sum, t) => sum + t.amount, 0);
      const expense = monthTransactions.filter((t) => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);

      months.push({
        month: monthLabel,
        income,
        expense,
        balance: income - expense,
      });
    }

    return months;
  }, [allTransactions, selectedMonth]);

  // Category breakdown sorted
  const categoryData = useMemo(() => {
    return Object.entries(stats.categoryBreakdown)
      .map(([id, data]) => ({
        name: getCategoryById(id)?.name || id,
        value: data.total,
        count: data.count,
      }))
      .sort((a, b) => b.value - a.value);
  }, [stats.categoryBreakdown]);

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
    }).format(value);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Analytics</h1>
          <p className="text-sm text-muted-foreground">Deep dive into your finances</p>
        </div>
        <MonthSelector />
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="stat-card income-gradient opacity-0 animate-fade-in">
          <div className="flex items-center gap-2 mb-2">
            <TrendingUp className="w-4 h-4 text-income" />
            <span className="text-xs text-muted-foreground">Avg. Income</span>
          </div>
          <p className="text-xl font-bold text-income">
            {formatCurrency(
              monthlyData.reduce((sum, m) => sum + m.income, 0) / monthlyData.filter((m) => m.income > 0).length || 0
            )}
          </p>
        </div>

        <div className="stat-card expense-gradient opacity-0 animate-fade-in stagger-1">
          <div className="flex items-center gap-2 mb-2">
            <TrendingDown className="w-4 h-4 text-expense" />
            <span className="text-xs text-muted-foreground">Avg. Expense</span>
          </div>
          <p className="text-xl font-bold text-expense">
            {formatCurrency(
              monthlyData.reduce((sum, m) => sum + m.expense, 0) / monthlyData.filter((m) => m.expense > 0).length || 0
            )}
          </p>
        </div>

        <div className="stat-card profit-gradient opacity-0 animate-fade-in stagger-2">
          <div className="flex items-center gap-2 mb-2">
            <Target className="w-4 h-4 text-chart-4" />
            <span className="text-xs text-muted-foreground">Best Month</span>
          </div>
          <p className="text-xl font-bold">
            {monthlyData.reduce((best, m) => (m.balance > best.balance ? m : best), monthlyData[0])?.month || '-'}
          </p>
        </div>

        <div className="stat-card savings-gradient opacity-0 animate-fade-in stagger-3">
          <div className="flex items-center gap-2 mb-2">
            <Award className="w-4 h-4 text-chart-5" />
            <span className="text-xs text-muted-foreground">Transactions</span>
          </div>
          <p className="text-xl font-bold">{stats.transactionCount}</p>
        </div>
      </div>

      {/* Income vs Expense Chart */}
      <div className="glass-card rounded-2xl p-6 opacity-0 animate-fade-in stagger-2">
        <h3 className="text-lg font-semibold mb-4">Income vs Expense (Last 6 Months)</h3>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthlyData} barGap={8}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="month" tick={{ fill: 'hsl(var(--muted-foreground))' }} />
              <YAxis tick={{ fill: 'hsl(var(--muted-foreground))' }} tickFormatter={(v) => `$${v / 1000}k`} />
              <Tooltip
                formatter={(value: number) => formatCurrency(value)}
                contentStyle={{
                  backgroundColor: 'hsl(var(--popover))',
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '12px',
                }}
              />
              <Legend />
              <Bar dataKey="income" name="Income" fill="hsl(var(--income))" radius={[4, 4, 0, 0]} />
              <Bar dataKey="expense" name="Expense" fill="hsl(var(--expense))" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Balance Trend */}
      <div className="glass-card rounded-2xl p-6 opacity-0 animate-fade-in stagger-3">
        <h3 className="text-lg font-semibold mb-4">Balance Trend</h3>
        <div className="h-[250px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={monthlyData}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="month" tick={{ fill: 'hsl(var(--muted-foreground))' }} />
              <YAxis tick={{ fill: 'hsl(var(--muted-foreground))' }} tickFormatter={(v) => `$${v / 1000}k`} />
              <Tooltip
                formatter={(value: number) => formatCurrency(value)}
                contentStyle={{
                  backgroundColor: 'hsl(var(--popover))',
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '12px',
                }}
              />
              <Line
                type="monotone"
                dataKey="balance"
                name="Balance"
                stroke="hsl(var(--primary))"
                strokeWidth={3}
                dot={{ fill: 'hsl(var(--primary))', strokeWidth: 2 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Category Breakdown Table */}
      {categoryData.length > 0 && (
        <div className="glass-card rounded-2xl p-6 opacity-0 animate-fade-in stagger-4">
          <h3 className="text-lg font-semibold mb-4">Expense Breakdown</h3>
          <div className="space-y-3">
            {categoryData.map((cat, index) => {
              const percentage = (cat.value / stats.totalExpense) * 100;
              return (
                <div key={cat.name} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">{cat.name}</span>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-muted-foreground">{cat.count} txn</span>
                      <span className="font-semibold tabular-nums">{formatCurrency(cat.value)}</span>
                    </div>
                  </div>
                  <div className="h-2 bg-secondary rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary rounded-full transition-all duration-500"
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
