import { useMemo } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from 'recharts';
import { useApp } from '@/contexts/AppContext';
import { getCategoryById } from '@/lib/categories';

export function CategoryChart() {
  const { stats, loading } = useApp();

  const chartData = useMemo(() => {
    return Object.entries(stats.categoryBreakdown)
      .map(([category, data]) => {
        const cat = getCategoryById(category);
        return {
          name: cat?.name || category,
          value: data.total,
          color: cat?.color || 'hsl(var(--muted-foreground))',
        };
      })
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);
  }, [stats.categoryBreakdown]);

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
    }).format(value);
  };

  if (loading) {
    return (
      <div className="glass-card rounded-2xl p-6">
        <div className="h-6 w-32 bg-muted rounded mb-4 animate-pulse" />
        <div className="h-[250px] flex items-center justify-center">
          <div className="w-40 h-40 rounded-full bg-muted animate-pulse" />
        </div>
      </div>
    );
  }

  if (chartData.length === 0) {
    return (
      <div className="glass-card rounded-2xl p-6">
        <h3 className="text-lg font-semibold mb-4">Spending by Category</h3>
        <div className="h-[250px] flex items-center justify-center">
          <p className="text-muted-foreground text-center">
            No expenses recorded this month.<br />
            Add some transactions to see the breakdown.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="glass-card rounded-2xl p-6 opacity-0 animate-fade-in stagger-2">
      <h3 className="text-lg font-semibold mb-4">Spending by Category</h3>
      <div className="h-[280px]">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={chartData}
              cx="50%"
              cy="45%"
              innerRadius={50}
              outerRadius={90}
              paddingAngle={3}
              dataKey="value"
            >
              {chartData.map((entry, index) => (
                <Cell 
                  key={`cell-${index}`} 
                  fill={entry.color}
                  className="transition-all duration-200 hover:opacity-80"
                  stroke="transparent"
                />
              ))}
            </Pie>
            <Tooltip
              formatter={(value: number) => formatCurrency(value)}
              contentStyle={{
                backgroundColor: 'hsl(var(--popover))',
                border: '1px solid hsl(var(--border))',
                borderRadius: '12px',
                padding: '8px 12px',
              }}
              labelStyle={{ color: 'hsl(var(--foreground))' }}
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
