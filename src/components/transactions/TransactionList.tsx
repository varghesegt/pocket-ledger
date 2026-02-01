import { format, parseISO } from 'date-fns';
import { Edit2, Trash2 } from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import { getCategoryById } from '@/lib/categories';
import { cn } from '@/lib/utils';
import { Transaction } from '@/lib/db';

interface TransactionListProps {
  limit?: number;
  showActions?: boolean;
  searchQuery?: string;
  filterType?: 'all' | 'income' | 'expense';
  filterCategory?: string;
}

export function TransactionList({
  limit,
  showActions = false,
  searchQuery = '',
  filterType = 'all',
  filterCategory = '',
}: TransactionListProps) {
  const { transactions, loading, deleteTransaction, setEditingTransaction, setShowAddModal } = useApp();

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
    }).format(amount);
  };

  const filteredTransactions = transactions
    .filter((t) => {
      if (filterType !== 'all' && t.type !== filterType) return false;
      if (filterCategory && t.category !== filterCategory) return false;
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        const category = getCategoryById(t.category);
        return (
          t.note.toLowerCase().includes(query) ||
          category?.name.toLowerCase().includes(query) ||
          t.amount.toString().includes(query)
        );
      }
      return true;
    })
    .slice(0, limit);

  const handleEdit = (transaction: Transaction) => {
    setEditingTransaction(transaction);
    setShowAddModal(true);
  };

  const handleDelete = async (id: string) => {
    if (window.confirm('Are you sure you want to delete this transaction?')) {
      await deleteTransaction(id);
    }
  };

  if (loading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="transaction-item animate-pulse">
            <div className="w-10 h-10 rounded-full bg-muted" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-24 bg-muted rounded" />
              <div className="h-3 w-32 bg-muted rounded" />
            </div>
            <div className="h-5 w-16 bg-muted rounded" />
          </div>
        ))}
      </div>
    );
  }

  if (filteredTransactions.length === 0) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">
          {searchQuery || filterType !== 'all' || filterCategory
            ? 'No transactions match your filters'
            : 'No transactions yet. Add your first one!'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {filteredTransactions.map((transaction, index) => {
        const category = getCategoryById(transaction.category);
        const Icon = category?.icon;

        return (
          <div
            key={transaction.id}
            className="transaction-item opacity-0 animate-fade-in group"
            style={{ animationDelay: `${index * 50}ms` }}
          >
            <div
              className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0"
              style={{ backgroundColor: `${category?.color}20` }}
            >
              {Icon && <Icon className="w-5 h-5" style={{ color: category?.color }} />}
            </div>

            <div className="flex-1 min-w-0">
              <p className="font-medium truncate">{category?.name || transaction.category}</p>
              <p className="text-sm text-muted-foreground truncate">
                {transaction.note || 'No note'} • {format(parseISO(transaction.date), 'MMM d')}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <span
                className={cn(
                  'font-semibold tabular-nums',
                  transaction.type === 'income' ? 'text-income' : 'text-expense'
                )}
              >
                {transaction.type === 'income' ? '+' : '-'}
                {formatCurrency(transaction.amount)}
              </span>

              {showActions && (
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={() => handleEdit(transaction)}
                    className="p-2 rounded-lg hover:bg-secondary transition-colors"
                  >
                    <Edit2 className="w-4 h-4 text-muted-foreground" />
                  </button>
                  <button
                    onClick={() => handleDelete(transaction.id)}
                    className="p-2 rounded-lg hover:bg-destructive/10 transition-colors"
                  >
                    <Trash2 className="w-4 h-4 text-destructive" />
                  </button>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
