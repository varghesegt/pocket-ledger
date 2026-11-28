import { useMemo, useState } from 'react';
import { format, isToday, isYesterday } from 'date-fns';
import { Copy, Edit2, Trash2, Calendar, Tag } from 'lucide-react';
import { toast } from 'sonner';
import { useApp } from '@/contexts/AppContext';
import { getCategoryById, getPaymentMethodById } from '@/lib/categories';
import { cn } from '@/lib/utils';
import { Transaction } from '@/lib/db';
import { getTodayDateKey, parseDateKey } from '@/lib/format';
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerDescription,
  DrawerFooter,
} from '@/components/ui/drawer';

export type TransactionSortBy = 'date-desc' | 'date-asc' | 'amount-desc' | 'amount-asc';

interface TransactionListProps {
  transactionsOverride?: Transaction[];
  limit?: number;
  showActions?: boolean;
  groupByDate?: boolean;
  searchQuery?: string;
  filterType?: 'all' | 'income' | 'expense';
  filterCategory?: string;
  filterPaymentMethod?: string;
  sortBy?: TransactionSortBy;
}

function formatGroupDateLabel(dateStr: string): string {
  const parsed = parseDateKey(dateStr);
  if (isToday(parsed)) return 'Today';
  if (isYesterday(parsed)) return 'Yesterday';
  return format(parsed, 'EEE, MMM d');
}

export function TransactionList({
  transactionsOverride,
  limit,
  showActions = false,
  groupByDate = true,
  searchQuery = '',
  filterType = 'all',
  filterCategory = '',
  filterPaymentMethod = '',
  sortBy = 'date-desc',
}: TransactionListProps) {
  const {
    transactions: contextTransactions,
    loading,
    deleteTransaction,
    restoreTransaction,
    setEditingTransaction,
    setPrefillTransaction,
    setShowAddModal,
    allCategories,
    formatMoney,
  } = useApp();

  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);

  const sourceTransactions = transactionsOverride ?? contextTransactions;

  const filteredTransactions = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const list = sourceTransactions.filter((t) => {
      if (filterType !== 'all' && t.type !== filterType) return false;
      if (filterCategory && t.category !== filterCategory) return false;
      if (filterPaymentMethod && (t.paymentMethod ?? 'upi') !== filterPaymentMethod) return false;
      if (query) {
        const category = getCategoryById(t.category, allCategories);
        const pm = getPaymentMethodById(t.paymentMethod);
        return (
          t.note.toLowerCase().includes(query) ||
          (category?.name.toLowerCase().includes(query) ?? false) ||
          pm.name.toLowerCase().includes(query) ||
          t.amount.toString().includes(query)
        );
      }
      return true;
    });

    const sorted = [...list].sort((a, b) => {
      switch (sortBy) {
        case 'date-asc':
          return a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt);
        case 'amount-desc':
          return b.amount - a.amount;
        case 'amount-asc':
          return a.amount - b.amount;
        case 'date-desc':
        default:
          return b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);
      }
    });

    return typeof limit === 'number' ? sorted.slice(0, limit) : sorted;
  }, [
    sourceTransactions,
    filterType,
    filterCategory,
    filterPaymentMethod,
    searchQuery,
    sortBy,
    limit,
    allCategories,
  ]);

  const groupedTransactions = useMemo(() => {
    if (!groupByDate || sortBy === 'amount-desc' || sortBy === 'amount-asc') {
      return [{ date: 'all', label: '', items: filteredTransactions, net: 0 }];
    }

    const groups = new Map<string, Transaction[]>();
    for (const tx of filteredTransactions) {
      const existing = groups.get(tx.date) ?? [];
      existing.push(tx);
      groups.set(tx.date, existing);
    }

    return Array.from(groups.entries()).map(([date, items]) => {
      const net = items.reduce(
        (sum, t) => (t.type === 'income' ? sum + t.amount : sum - t.amount),
        0
      );
      return {
        date,
        label: formatGroupDateLabel(date),
        items,
        net,
      };
    });
  }, [filteredTransactions, groupByDate, sortBy]);

  const handleEdit = (transaction: Transaction) => {
    setSelectedTx(null);
    setPrefillTransaction(null);
    setEditingTransaction(transaction);
    setShowAddModal(true);
  };

  const handleDuplicate = (transaction: Transaction) => {
    setSelectedTx(null);
    setEditingTransaction(null);
    setPrefillTransaction({
      type: transaction.type,
      amount: transaction.amount,
      category: transaction.category,
      paymentMethod: transaction.paymentMethod ?? 'upi',
      note: transaction.note,
      date: getTodayDateKey(),
    });
    setShowAddModal(true);
  };

  const handleDelete = async (transaction: Transaction) => {
    setSelectedTx(null);
    await deleteTransaction(transaction.id);
    toast.success('Transaction deleted', {
      action: {
        label: 'Undo',
        onClick: () => {
          void restoreTransaction(transaction);
        },
      },
    });
  };

  if (loading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="transaction-item animate-pulse">
            <div className="w-10 h-10 rounded-full bg-muted" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-28 bg-muted rounded" />
              <div className="h-3 w-36 bg-muted rounded" />
            </div>
            <div className="h-5 w-16 bg-muted rounded" />
          </div>
        ))}
      </div>
    );
  }

  if (filteredTransactions.length === 0) {
    return (
      <div className="text-center py-10 px-4">
        <p className="text-muted-foreground text-sm">
          {searchQuery || filterType !== 'all' || filterCategory || filterPaymentMethod
            ? 'No transactions match your filters'
            : 'No transactions yet for this month. Tap + to log your first entry!'}
        </p>
      </div>
    );
  }

  const selectedCategory = selectedTx ? getCategoryById(selectedTx.category, allCategories) : undefined;
  const selectedPayment = selectedTx ? getPaymentMethodById(selectedTx.paymentMethod) : undefined;

  return (
    <>
      <div className="space-y-5">
        {groupedTransactions.map((group) => (
          <div key={group.date} className="space-y-2">
            {group.label && (
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {group.label}
                </span>
                <span
                  className={cn(
                    'text-xs font-medium tabular-nums',
                    group.net >= 0 ? 'text-income' : 'text-muted-foreground'
                  )}
                >
                  {group.net > 0 ? '+' : ''}
                  {formatMoney(group.net)}
                </span>
              </div>
            )}

            <div className="space-y-2">
              {group.items.map((transaction) => {
                const category = getCategoryById(transaction.category, allCategories);
                const Icon = category?.icon;
                const pm = getPaymentMethodById(transaction.paymentMethod);

                return (
                  <div
                    key={transaction.id}
                    onClick={() => setSelectedTx(transaction)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedTx(transaction);
                      }
                    }}
                    className="transaction-item group cursor-pointer"
                  >
                    <div
                      className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0"
                      style={{ backgroundColor: `${category?.color ?? 'hsl(var(--muted-foreground))'}20` }}
                    >
                      {Icon && <Icon className="w-5 h-5" style={{ color: category?.color }} />}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-sm md:text-base truncate">
                          {category?.name || transaction.category}
                        </p>
                        <span className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded-md bg-secondary text-[10px] font-medium text-muted-foreground">
                          {pm.shortName}
                        </span>
                      </div>
                      <p className="text-xs md:text-sm text-muted-foreground truncate">
                        {transaction.note || pm.shortName} • {format(parseDateKey(transaction.date), 'MMM d')}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          'font-semibold tabular-nums text-sm md:text-base whitespace-nowrap',
                          transaction.type === 'income' ? 'text-income' : 'text-expense'
                        )}
                      >
                        {transaction.type === 'income' ? '+' : '-'}
                        {formatMoney(transaction.amount)}
                      </span>

                      {showActions && (
                        <div
                          className="hidden md:flex items-center gap-1 opacity-70 group-hover:opacity-100 transition-opacity"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => handleEdit(transaction)}
                            aria-label="Edit transaction"
                            className="p-2 rounded-lg hover:bg-secondary transition-colors"
                          >
                            <Edit2 className="w-4 h-4 text-muted-foreground" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(transaction)}
                            aria-label="Delete transaction"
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
          </div>
        ))}
      </div>

      {/* Mobile-First Transaction Detail & Actions Drawer */}
      <Drawer open={Boolean(selectedTx)} onOpenChange={(open) => !open && setSelectedTx(null)}>
        <DrawerContent className="max-w-lg mx-auto">
          {selectedTx && (
            <>
              <DrawerHeader className="text-left">
                <div className="flex items-center gap-3">
                  <div
                    className="w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0"
                    style={{
                      backgroundColor: `${selectedCategory?.color ?? 'hsl(var(--muted-foreground))'}20`,
                    }}
                  >
                    {selectedCategory?.icon && (
                      <selectedCategory.icon
                        className="w-6 h-6"
                        style={{ color: selectedCategory.color }}
                      />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <DrawerTitle className="truncate">
                      {selectedCategory?.name || selectedTx.category}
                    </DrawerTitle>
                    <DrawerDescription className="capitalize">
                      {selectedTx.type} • {selectedPayment?.name}
                    </DrawerDescription>
                  </div>
                  <div
                    className={cn(
                      'text-xl font-bold tabular-nums',
                      selectedTx.type === 'income' ? 'text-income' : 'text-expense'
                    )}
                  >
                    {selectedTx.type === 'income' ? '+' : '-'}
                    {formatMoney(selectedTx.amount)}
                  </div>
                </div>
              </DrawerHeader>

              <div className="px-4 py-2 space-y-2.5 text-sm">
                <div className="flex items-center justify-between p-3 rounded-xl bg-secondary/60">
                  <span className="flex items-center gap-2 text-muted-foreground">
                    <Calendar className="w-4 h-4" />
                    Date
                  </span>
                  <span className="font-medium">
                    {format(parseDateKey(selectedTx.date), 'EEEE, MMM d, yyyy')}
                  </span>
                </div>

                {selectedTx.note && (
                  <div className="flex items-start justify-between gap-4 p-3 rounded-xl bg-secondary/60">
                    <span className="flex items-center gap-2 text-muted-foreground flex-shrink-0">
                      <Tag className="w-4 h-4" />
                      Note
                    </span>
                    <span className="font-medium text-right break-words">{selectedTx.note}</span>
                  </div>
                )}
              </div>

              <DrawerFooter className="grid grid-cols-3 gap-2 pt-3 pb-6">
                <button
                  type="button"
                  onClick={() => handleEdit(selectedTx)}
                  className="btn-secondary flex items-center justify-center gap-1.5 px-3 text-sm"
                >
                  <Edit2 className="w-4 h-4" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleDuplicate(selectedTx)}
                  className="btn-secondary flex items-center justify-center gap-1.5 px-3 text-sm"
                >
                  <Copy className="w-4 h-4" />
                  Duplicate
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(selectedTx)}
                  className="px-3 py-3 rounded-xl bg-destructive/15 text-destructive font-medium flex items-center justify-center gap-1.5 text-sm hover:bg-destructive/25 transition-colors min-h-[44px]"
                >
                  <Trash2 className="w-4 h-4" />
                  Delete
                </button>
              </DrawerFooter>
            </>
          )}
        </DrawerContent>
      </Drawer>
    </>
  );
}
