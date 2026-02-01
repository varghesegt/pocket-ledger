import { Wallet } from 'lucide-react';
import { StatsGrid } from '@/components/dashboard/StatsGrid';
import { CategoryChart } from '@/components/dashboard/CategoryChart';
import { InsightsPanel } from '@/components/dashboard/InsightsPanel';
import { TransactionList } from '@/components/transactions/TransactionList';
import { MonthSelector } from '@/components/common/MonthSelector';
import { useApp } from '@/contexts/AppContext';

export default function Dashboard() {
  const { selectedMonth } = useApp();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-primary/60 flex items-center justify-center shadow-glow md:hidden">
            <Wallet className="w-5 h-5 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Dashboard</h1>
            <p className="text-sm text-muted-foreground">Track your finances</p>
          </div>
        </div>
        <MonthSelector />
      </div>

      {/* Stats Grid */}
      <StatsGrid />

      {/* Charts and Insights */}
      <div className="grid md:grid-cols-2 gap-6">
        <CategoryChart />
        <InsightsPanel />
      </div>

      {/* Recent Transactions */}
      <div className="glass-card rounded-2xl p-6 opacity-0 animate-fade-in stagger-4">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold">Recent Transactions</h3>
          <a
            href="/transactions"
            className="text-sm text-primary hover:underline font-medium"
          >
            View all
          </a>
        </div>
        <TransactionList limit={5} />
      </div>
    </div>
  );
}
