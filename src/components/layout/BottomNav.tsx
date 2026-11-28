import { NavLink, useLocation } from 'react-router-dom';
import { LayoutDashboard, Receipt, Target, BarChart3, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useApp } from '@/contexts/AppContext';

export function BottomNav() {
  const location = useLocation();
  const { setEditingTransaction, setPrefillTransaction, setShowAddModal } = useApp();

  const handleQuickAdd = () => {
    setEditingTransaction(null);
    setPrefillTransaction(null);
    setShowAddModal(true);
  };

  const leftItems = [
    { to: '/', icon: LayoutDashboard, label: 'Home' },
    { to: '/transactions', icon: Receipt, label: 'History' },
  ];

  const rightItems = [
    { to: '/budgets', icon: Target, label: 'Budgets' },
    { to: '/analytics', icon: BarChart3, label: 'Analytics' },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed bottom-0 left-0 right-0 md:hidden z-40 bg-card/90 backdrop-blur-xl border-t border-border/80 safe-area-pb"
    >
      <div className="grid grid-cols-5 items-center px-1 py-1.5">
        {leftItems.map((item) => {
          const isActive = location.pathname === item.to;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={cn('nav-item', isActive && 'nav-item-active')}
            >
              <item.icon className={cn('w-5 h-5', isActive ? 'text-primary' : 'text-muted-foreground')} />
              <span className={cn('text-[11px] font-medium', isActive ? 'text-primary' : 'text-muted-foreground')}>
                {item.label}
              </span>
            </NavLink>
          );
        })}

        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={handleQuickAdd}
            aria-label="Add transaction"
            className="-mt-5 w-13 h-13 w-12 h-12 rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/35 flex items-center justify-center transition-transform active:scale-95 hover:opacity-95"
          >
            <Plus className="w-6 h-6" />
          </button>
        </div>

        {rightItems.map((item) => {
          const isActive = location.pathname === item.to;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={cn('nav-item', isActive && 'nav-item-active')}
            >
              <item.icon className={cn('w-5 h-5', isActive ? 'text-primary' : 'text-muted-foreground')} />
              <span className={cn('text-[11px] font-medium', isActive ? 'text-primary' : 'text-muted-foreground')}>
                {item.label}
              </span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
