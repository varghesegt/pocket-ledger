import { useMemo } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from 'recharts';
import { useApp } from '@/contexts/AppContext';
import { getCategoryById } from '@/lib/categories';

export function CategoryChart() {
  const { stats, loading, allCategories, formatMoney } = useApp();

  const chartData = useMemo(() => {
    const sorted = Object.entries(stats.categoryBreakdown)
      .map(([category, data]) => {
        const cat = getCategoryById(category, allCategories);
        return {
          name: cat?.name || category,
          value: data.total,
          color: cat?.color || 'hsl(var(--muted-foreground))',
        };
      })
      .sort((a, b) => b.value - a.value);

    if (sorted.length <= 6) {
      return sorted;
    }

    const top = sorted.slice(0, 5);
    const remainderValue = sorted.slice(5).reduce((sum, item) => sum + item.value, 0);
    return [
      ...top,
      {
        name: 'Other Categories',
        value: remainderValue,
        color: 'hsl(var(--muted-foreground))',
      },
    ];
  }, [stats.categoryBreakdown, allCategories]);

  if (loading) {
    return (
      <div className="glass-card rounded-2xl p-5 md:p-6">
        <div className="h-6 w-36 bg-muted rounded mb-4 animate-pulse" />
        <div className="h-[240px] flex items-center justify-center">
          <div className="w-40 h-40 rounded-full bg-muted animate-pulse" />
        </div>
      </div>
    );
  }

  if (chartData.length === 0) {
    return (
      <div className="glass-card rounded-2xl p-5 md:p-6">
        <h3 className="text-base md:text-lg font-semibold mb-4">Spending by Category</h3>
        <div className="h-[220px] flex items-center justify-center">
          <p className="text-sm text-muted-foreground text-center">
            No expenses recorded this month.
            <br />
            Log a transaction to see your category split.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="glass-card rounded-2xl p-5 md:p-6">
      <h3 className="text-base md:text-lg font-semibold mb-3">Spending by Category</h3>
      <div className="h-[270px]">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={chartData}
              cx="50%"
              cy="44%"
              innerRadius={48}
              outerRadius={84}
              paddingAngle={3}
              dataKey="value"
            >
              {chartData.map((entry, index) => (
                <Cell
                  key={`cell-${index}`}
                  fill={entry.color}
                  className="transition-opacity duration-150 hover:opacity-80"
                  stroke="transparent"
                />
              ))}
            </Pie>
            <Tooltip
              formatter={(value: number) => formatMoney(value)}
              contentStyle={{
                backgroundColor: 'hsl(var(--popover))',
                border: '1px solid hsl(var(--border))',
                borderRadius: '12px',
                padding: '8px 12px',
                color: 'hsl(var(--popover-foreground))',
              }}
              itemStyle={{ color: 'hsl(var(--popover-foreground))' }}
            />
            <Legend
              layout="horizontal"
              verticalAlign="bottom"
              align="center"
              iconType="circle"
              iconSize={8}
              formatter={(value) => (
                <span className="text-xs text-muted-foreground">{value}</span>
              )}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
