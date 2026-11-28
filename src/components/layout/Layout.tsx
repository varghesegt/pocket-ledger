import { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Plus, Wallet, Settings, Eye, EyeOff, GraduationCap } from 'lucide-react';
import { BottomNav } from './BottomNav';
import { DesktopSidebar } from './DesktopSidebar';
import { useApp } from '@/contexts/AppContext';
import { cn } from '@/lib/utils';

interface LayoutProps {
  children: ReactNode;
}

export function Layout({ children }: LayoutProps) {
  const {
    setShowAddModal,
    setEditingTransaction,
    setPrefillTransaction,
    preferences,
    updatePreferences,
  } = useApp();
  const location = useLocation();

  const handleDesktopAdd = () => {
    setEditingTransaction(null);
    setPrefillTransaction(null);
    setShowAddModal(true);
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Desktop Sidebar */}
      <DesktopSidebar />

      {/* Mobile Top Header */}
      <header className="md:hidden sticky top-0 z-30 bg-white/90 backdrop-blur-xl border-b border-border/80 safe-area-pt">
        <div className="flex items-center justify-between px-4 h-14">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-primary to-emerald-500 flex items-center justify-center shadow-sm">
              <Wallet className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-base tracking-tight text-slate-900">Pocket Ledger</span>
          </Link>

          <div className="flex items-center gap-1">
            <Link
              to="/loan-calculator"
              aria-label="Education Loan Planner"
              className={cn(
                'p-2.5 rounded-xl transition-colors',
                location.pathname === '/loan-calculator'
                  ? 'bg-primary/10 text-primary'
                  : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
              )}
            >
              <GraduationCap className="w-4 h-4" />
            </Link>

            <button
              type="button"
              onClick={() => updatePreferences({ hideBalances: !preferences.hideBalances })}
              aria-label={preferences.hideBalances ? 'Show balances' : 'Hide balances'}
              className="p-2.5 rounded-xl hover:bg-secondary transition-colors text-muted-foreground hover:text-foreground"
            >
              {preferences.hideBalances ? <EyeOff className="w-4 h-4 text-primary" /> : <Eye className="w-4 h-4" />}
            </button>

            <Link
              to="/settings"
              aria-label="Settings"
              className={cn(
                'p-2.5 rounded-xl transition-colors',
                location.pathname === '/settings'
                  ? 'bg-primary/10 text-primary'
                  : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
              )}
            >
              <Settings className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="pb-24 md:pb-10 md:pl-64">
        <div className="max-w-5xl mx-auto px-4 py-4 md:py-6">
          {children}
        </div>
      </main>

      {/* Desktop Floating Quick Add */}
      <button
        type="button"
        onClick={handleDesktopAdd}
        className="hidden md:flex floating-button"
        aria-label="Add transaction"
      >
        <Plus className="w-6 h-6" />
      </button>

      {/* Mobile Bottom Nav */}
      <BottomNav />
    </div>
  );
}
