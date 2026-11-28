import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Receipt,
  Target,
  BarChart3,
  GraduationCap,
  Settings,
  Wallet,
  Plus,
  Eye,
  EyeOff,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { ThemeToggle } from '@/components/common/ThemeToggle';
import { useApp } from '@/contexts/AppContext';

const navItems = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/transactions', icon: Receipt, label: 'Transactions' },
  { to: '/budgets', icon: Target, label: 'Budgets & Bills' },
  { to: '/analytics', icon: BarChart3, label: 'Analytics' },
  { to: '/loan-calculator', icon: GraduationCap, label: 'Loan Planner' },
  { to: '/settings', icon: Settings, label: 'Settings' },
];

export function DesktopSidebar() {
  const location = useLocation();
  const {
    setEditingTransaction,
    setPrefillTransaction,
    setShowAddModal,
    preferences,
    updatePreferences,
  } = useApp();

  const handleQuickAdd = () => {
    setEditingTransaction(null);
    setPrefillTransaction(null);
    setShowAddModal(true);
  };

  return (
    <aside className="hidden md:flex fixed left-0 top-0 bottom-0 w-64 flex-col bg-card border-r border-border p-6 z-30">
      {/* Logo */}
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-primary/60 flex items-center justify-center shadow-glow">
          <Wallet className="w-5 h-5 text-primary-foreground" />
        </div>
        <div>
          <h1 className="font-bold text-lg leading-tight">Pocket Ledger</h1>
          <p className="text-xs text-muted-foreground">Personal Finance</p>
        </div>
      </div>

      {/* Quick Add */}
      <button
        type="button"
        onClick={handleQuickAdd}
        className="btn-primary w-full flex items-center justify-center gap-2 mb-6 shadow-md shadow-primary/20"
      >
        <Plus className="w-5 h-5" />
        Add Transaction
      </button>

      {/* Navigation */}
      <nav className="flex-1 space-y-1">
        {navItems.map((item) => {
          const isActive = location.pathname === item.to;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={cn(
                'flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition-all duration-150',
                isActive
                  ? 'bg-primary/10 text-primary'
                  : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
              )}
            >
              <item.icon className="w-5 h-5" />
              {item.label}
            </NavLink>
          );
        })}
      </nav>

      {/* Controls */}
      <div className="pt-4 border-t border-border space-y-3">
        <button
          type="button"
          onClick={() => updatePreferences({ hideBalances: !preferences.hideBalances })}
          className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-secondary/70 hover:bg-secondary transition-colors text-sm"
        >
          <span className="text-muted-foreground">
            {preferences.hideBalances ? 'Amounts Hidden' : 'Hide Amounts'}
          </span>
          {preferences.hideBalances ? (
            <EyeOff className="w-4 h-4 text-primary" />
          ) : (
            <Eye className="w-4 h-4 text-muted-foreground" />
          )}
        </button>

        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">Appearance</span>
          <ThemeToggle />
        </div>
      </div>

      <p className="text-xs text-muted-foreground text-center mt-4">
        100% Offline &amp; Local
      </p>
    </aside>
  );
}
