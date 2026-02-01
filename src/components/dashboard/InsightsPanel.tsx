import { Lightbulb, TrendingUp, TrendingDown, AlertTriangle } from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import { getCategoryById } from '@/lib/categories';
import { cn } from '@/lib/utils';

export function InsightsPanel() {
  const { stats, insights, loading } = useApp();

  if (loading) {
    return (
      <div className="glass-card rounded-2xl p-6">
        <div className="h-6 w-32 bg-muted rounded mb-4 animate-pulse" />
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-12 bg-muted rounded-xl animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  const getInsightIcon = (message: string) => {
    if (message.includes('Great job') || message.includes('saving')) {
      return { icon: TrendingUp, color: 'text-income bg-income/10' };
    }
    if (message.includes('Warning') || message.includes('low')) {
      return { icon: AlertTriangle, color: 'text-expense bg-expense/10' };
    }
    if (message.includes('spent most')) {
      return { icon: TrendingDown, color: 'text-chart-4 bg-chart-4/10' };
    }
    return { icon: Lightbulb, color: 'text-chart-3 bg-chart-3/10' };
  };

  const allInsights = [...insights];

  // Add category insight
  if (stats.highestExpenseCategory) {
    const cat = getCategoryById(stats.highestExpenseCategory);
    const amount = stats.categoryBreakdown[stats.highestExpenseCategory]?.total || 0;
    allInsights.push(
      `${cat?.name || stats.highestExpenseCategory} is your biggest expense at $${amount.toFixed(0)}`
    );
  }

  if (allInsights.length === 0) {
    allInsights.push('Start adding transactions to get personalized insights!');
  }

  return (
    <div className="glass-card rounded-2xl p-6 opacity-0 animate-fade-in stagger-3">
      <div className="flex items-center gap-2 mb-4">
        <Lightbulb className="w-5 h-5 text-chart-3" />
        <h3 className="text-lg font-semibold">Insights</h3>
      </div>
      <div className="space-y-3">
        {allInsights.slice(0, 4).map((insight, index) => {
          const { icon: Icon, color } = getInsightIcon(insight);
          return (
            <div
              key={index}
              className={cn(
                'flex items-start gap-3 p-3 rounded-xl transition-all duration-200 hover:scale-[1.02]',
                color.split(' ')[1]
              )}
            >
              <Icon className={cn('w-5 h-5 mt-0.5 flex-shrink-0', color.split(' ')[0])} />
              <p className="text-sm leading-relaxed">{insight}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
