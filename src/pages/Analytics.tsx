import { useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  Legend,
} from 'recharts';
import { format, subMonths } from 'date-fns';
import { useApp } from '@/contexts/AppContext';
import { MonthSelector } from '@/components/common/MonthSelector';
import { ExpenseReductionPanel } from '@/components/dashboard/ExpenseReductionPanel';
import { getCategoryById, getPaymentMethodById } from '@/lib/categories';
import { parseMonthKey } from '@/lib/format';
import { TrendingUp, TrendingDown, Target, Award, CreditCard, Layers } from 'lucide-react';

export default function Analytics() {
  const { allTransactions, stats, overallStats, selectedMonth, allCategories, formatMoney } = useApp();

  const monthlyData = useMemo(() => {
    const currentDate = parseMonthKey(selectedMonth);
    const months: { month: string; income: number; expense: number; balance: number }[] = [];

    for (let i = 5; i >= 0; i--) {
      const date = subMonths(currentDate, i);
      const monthKey = format(date, 'yyyy-MM');
      const monthLabel = format(date, 'MMM');

      const monthTransactions = allTransactions.filter((t) => t.month === monthKey);
      const income = monthTransactions
        .filter((t) => t.type === 'income')
        .reduce((sum, t) => sum + t.amount, 0);
      const expense = monthTransactions
        .filter((t) => t.type === 'expense')
        .reduce((sum, t) => sum + t.amount, 0);

      months.push({
        month: monthLabel,
        income,
        expense,
        balance: income - expense,
      });
    }

    return months;
  }, [allTransactions, selectedMonth]);

  const avgIncome = useMemo(() => {
    const active = monthlyData.filter((m) => m.income > 0);
    if (active.length === 0) return 0;
    return active.reduce((sum, m) => sum + m.income, 0) / active.length;
  }, [monthlyData]);

  const avgExpense = useMemo(() => {
    const active = monthlyData.filter((m) => m.expense > 0);
    if (active.length === 0) return 0;
    return active.reduce((sum, m) => sum + m.expense, 0) / active.length;
  }, [monthlyData]);

  const bestMonth = useMemo(() => {
    const active = monthlyData.filter((m) => m.income > 0 || m.expense > 0);
    if (active.length === 0) return '—';
    return active.reduce((best, m) => (m.balance > best.balance ? m : best), active[0]).month;
  }, [monthlyData]);

  const categoryData = useMemo(() => {
    return Object.entries(stats.categoryBreakdown)
      .map(([id, data]) => {
        const cat = getCategoryById(id, allCategories);
        return {
          id,
          name: cat?.name || id,
          color: cat?.color || 'hsl(var(--primary))',
          value: data.total,
          count: data.count,
        };
      })
      .sort((a, b) => b.value - a.value);
  }, [stats.categoryBreakdown, allCategories]);

  const paymentMethodData = useMemo(() => {
    return Object.entries(stats.paymentMethodBreakdown)
      .map(([id, data]) => {
        const pm = getPaymentMethodById(id);
        return {
          id,
          name: pm.name,
          value: data.total,
          count: data.count,
        };
      })
      .sort((a, b) => b.value - a.value);
  }, [stats.paymentMethodBreakdown]);

  return (
    <div className="space-y-5 md:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold">Analytics</h1>
          <p className="text-xs md:text-sm text-muted-foreground">
            6-month trends and category insights
          </p>
        </div>
        <MonthSelector />
      </div>

      {/* All-Time Summary Strip */}
      <div className="glass-card rounded-2xl p-4 md:p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-primary" />
            <h2 className="text-sm md:text-base font-semibold">All-Time Total Ledger</h2>
          </div>
          <span className="text-xs text-muted-foreground">
            {overallStats.transactionCount} entries across {overallStats.activeMonthsCount} mo
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="p-3 rounded-xl bg-secondary/50">
            <p className="text-[11px] text-muted-foreground">Total Income</p>
            <p className="text-base font-bold text-income tabular-nums truncate">
              {formatMoney(overallStats.totalIncome)}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-secondary/50">
            <p className="text-[11px] text-muted-foreground">Total Expense</p>
            <p className="text-base font-bold text-expense tabular-nums truncate">
              {formatMoney(overallStats.totalExpense)}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-secondary/50">
            <p className="text-[11px] text-muted-foreground">Net Saved</p>
            <p className="text-base font-bold tabular-nums truncate">
              {formatMoney(overallStats.netBalance)}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-secondary/50">
            <p className="text-[11px] text-muted-foreground">Overall Savings Rate</p>
            <p className="text-base font-bold tabular-nums">
              {overallStats.totalIncome > 0 ? `${overallStats.savingsPercentage.toFixed(1)}%` : '—'}
            </p>
          </div>
        </div>
      </div>

      {/* Where to Reduce Expenses (Full Breakdown) */}
      <ExpenseReductionPanel maxItems={8} />

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <div className="stat-card income-gradient">
          <div className="flex items-center gap-2 mb-2">
            <TrendingUp className="w-4 h-4 text-income" />
            <span className="text-xs text-muted-foreground">Avg. Income</span>
          </div>
          <p className="text-lg md:text-xl font-bold text-income tabular-nums truncate">
            {formatMoney(avgIncome)}
          </p>
        </div>

        <div className="stat-card expense-gradient">
          <div className="flex items-center gap-2 mb-2">
            <TrendingDown className="w-4 h-4 text-expense" />
            <span className="text-xs text-muted-foreground">Avg. Expense</span>
          </div>
          <p className="text-lg md:text-xl font-bold text-expense tabular-nums truncate">
            {formatMoney(avgExpense)}
          </p>
        </div>

        <div className="stat-card profit-gradient">
          <div className="flex items-center gap-2 mb-2">
            <Target className="w-4 h-4 text-chart-4" />
            <span className="text-xs text-muted-foreground">Best Month</span>
          </div>
          <p className="text-lg md:text-xl font-bold">{bestMonth}</p>
        </div>

        <div className="stat-card savings-gradient">
          <div className="flex items-center gap-2 mb-2">
            <Award className="w-4 h-4 text-chart-5" />
            <span className="text-xs text-muted-foreground">Entries</span>
          </div>
          <p className="text-lg md:text-xl font-bold tabular-nums">{stats.transactionCount}</p>
        </div>
      </div>

      {/* Income vs Expense Chart */}
      <div className="glass-card rounded-2xl p-4 md:p-6">
        <h3 className="text-base md:text-lg font-semibold mb-4">Income vs Expense (6 Months)</h3>
        <div className="h-[260px] md:h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthlyData} barGap={6}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="month" tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }} />
              <YAxis
                width={56}
                tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}
                tickFormatter={(v: number) => formatMoney(v, { compact: true })}
              />
              <Tooltip
                formatter={(value: number) => formatMoney(value)}
                contentStyle={{
                  backgroundColor: 'hsl(var(--popover))',
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '12px',
                  color: 'hsl(var(--popover-foreground))',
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
      <div className="glass-card rounded-2xl p-4 md:p-6">
        <h3 className="text-base md:text-lg font-semibold mb-4">Net Balance Trend</h3>
        <div className="h-[220px] md:h-[250px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={monthlyData}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="month" tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }} />
              <YAxis
                width={56}
                tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}
                tickFormatter={(v: number) => formatMoney(v, { compact: true })}
              />
              <Tooltip
                formatter={(value: number) => formatMoney(value)}
                contentStyle={{
                  backgroundColor: 'hsl(var(--popover))',
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '12px',
                  color: 'hsl(var(--popover-foreground))',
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

      {/* Breakdown Grids */}
      <div className="grid md:grid-cols-2 gap-4 md:gap-6">
        {categoryData.length > 0 && (
          <div className="glass-card rounded-2xl p-4 md:p-6">
            <h3 className="text-base md:text-lg font-semibold mb-4">Expense by Category</h3>
            <div className="space-y-3.5">
              {categoryData.map((cat) => {
                const percentage = stats.totalExpense > 0 ? (cat.value / stats.totalExpense) * 100 : 0;
                return (
                  <div key={cat.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium truncate mr-2">{cat.name}</span>
                      <div className="flex items-center gap-2.5 flex-shrink-0">
                        <span className="text-xs text-muted-foreground">
                          {cat.count} ({percentage.toFixed(0)}%)
                        </span>
                        <span className="font-semibold tabular-nums">{formatMoney(cat.value)}</span>
                      </div>
                    </div>
                    <div className="h-2 bg-secondary rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${percentage}%`, backgroundColor: cat.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {paymentMethodData.length > 0 && (
          <div className="glass-card rounded-2xl p-4 md:p-6">
            <div className="flex items-center gap-2 mb-4">
              <CreditCard className="w-5 h-5 text-primary" />
              <h3 className="text-base md:text-lg font-semibold">Spending by Method</h3>
            </div>
            <div className="space-y-3.5">
              {paymentMethodData.map((pm) => {
                const percentage = stats.totalExpense > 0 ? (pm.value / stats.totalExpense) * 100 : 0;
                return (
                  <div key={pm.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium">{pm.name}</span>
                      <div className="flex items-center gap-2.5">
                        <span className="text-xs text-muted-foreground">
                          {pm.count} ({percentage.toFixed(0)}%)
                        </span>
                        <span className="font-semibold tabular-nums">{formatMoney(pm.value)}</span>
                      </div>
                    </div>
                    <div className="h-2 bg-secondary rounded-full overflow-hidden">
                      <div
                        className="h-full bg-chart-4 rounded-full transition-all duration-300"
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
    </div>
  );
}
