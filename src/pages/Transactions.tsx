import { useMemo, useState } from 'react';
import { Search, Filter, ArrowUpDown } from 'lucide-react';
import { TransactionList, TransactionSortBy } from '@/components/transactions/TransactionList';
import { MonthSelector } from '@/components/common/MonthSelector';
import { useApp } from '@/contexts/AppContext';
import { PAYMENT_METHODS } from '@/lib/categories';
import { cn } from '@/lib/utils';

export default function Transactions() {
  const { transactions, allTransactions, overallStats, allCategories, formatMoney } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'income' | 'expense'>('all');
  const [filterCategory, setFilterCategory] = useState('');
  const [filterPaymentMethod, setFilterPaymentMethod] = useState('');
  const [scope, setScope] = useState<'month' | 'all'>('month');
  const [sortBy, setSortBy] = useState<TransactionSortBy>('date-desc');
  const [showFilters, setShowFilters] = useState(false);

  const activeSource = scope === 'all' ? allTransactions : transactions;

  const filteredSummary = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const matching = activeSource.filter((t) => {
      if (filterType !== 'all' && t.type !== filterType) return false;
      if (filterCategory && t.category !== filterCategory) return false;
      if (filterPaymentMethod && (t.paymentMethod ?? 'upi') !== filterPaymentMethod) return false;
      if (query) {
        return (
          t.note.toLowerCase().includes(query) ||
          t.category.toLowerCase().includes(query) ||
          t.amount.toString().includes(query)
        );
      }
      return true;
    });

    const income = matching.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const expense = matching.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    return {
      count: matching.length,
      income,
      expense,
      net: income - expense,
    };
  }, [activeSource, filterType, filterCategory, filterPaymentMethod, searchQuery]);

  const hasActiveFilters =
    filterType !== 'all' || filterCategory !== '' || filterPaymentMethod !== '' || scope === 'all';

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Header & Quick Scope Switch */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold">Transactions</h1>
          <p className="text-xs md:text-sm text-muted-foreground">
            Tap any entry to edit, duplicate, or delete
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex p-1 bg-secondary rounded-xl">
            {(['month', 'all'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setScope(s)}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors',
                  scope === s
                    ? 'bg-white text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {s === 'month' ? 'This Month' : 'All Time'}
              </button>
            ))}
          </div>
          {scope === 'month' && <MonthSelector />}
        </div>
      </div>

      {/* Search, Sort & Filter */}
      <div className="space-y-3">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search notes, categories, amounts..."
              className="input-field pl-10 py-2.5 text-sm"
            />
          </div>

          <div className="relative">
            <select
              aria-label="Sort transactions"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as TransactionSortBy)}
              className="input-field py-2.5 pl-3 pr-8 text-sm appearance-none cursor-pointer w-auto min-w-[110px]"
            >
              <option value="date-desc">Newest</option>
              <option value="date-asc">Oldest</option>
              <option value="amount-desc">Highest</option>
              <option value="amount-asc">Lowest</option>
            </select>
            <ArrowUpDown className="w-3.5 h-3.5 text-muted-foreground absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          <button
            type="button"
            onClick={() => setShowFilters(!showFilters)}
            aria-label="Toggle filters"
            className={cn(
              'relative p-3 rounded-xl transition-all duration-150 min-w-[44px] flex items-center justify-center',
              showFilters || hasActiveFilters
                ? 'bg-primary text-primary-foreground'
                : 'bg-secondary hover:bg-secondary/80'
            )}
          >
            <Filter className="w-4 h-4" />
            {hasActiveFilters && !showFilters && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-white" />
            )}
          </button>
        </div>

        {/* Filter Options */}
        {showFilters && (
          <div className="glass-card rounded-2xl p-4 space-y-4">
            {/* Scope & Type */}
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-2">Range</p>
                <div className="flex gap-2">
                  {(['month', 'all'] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setScope(s)}
                      className={cn(
                        'flex-1 px-3 py-2 rounded-lg text-xs font-medium transition-colors',
                        scope === s ? 'bg-primary text-primary-foreground' : 'bg-secondary hover:bg-secondary/80'
                      )}
                    >
                      {s === 'month' ? 'Selected Month' : 'All History'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs font-medium text-muted-foreground mb-2">Type</p>
                <div className="flex gap-2">
                  {(['all', 'income', 'expense'] as const).map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setFilterType(type)}
                      className={cn(
                        'flex-1 px-3 py-2 rounded-lg text-xs font-medium capitalize transition-colors',
                        filterType === type
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-secondary hover:bg-secondary/80'
                      )}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Payment Method Filter */}
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-2">Payment Method</p>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setFilterPaymentMethod('')}
                  className={cn(
                    'px-3 py-1.5 rounded-lg text-xs font-medium transition-colors',
                    filterPaymentMethod === ''
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-secondary hover:bg-secondary/80'
                  )}
                >
                  All
                </button>
                {PAYMENT_METHODS.map((pm) => (
                  <button
                    key={pm.id}
                    type="button"
                    onClick={() => setFilterPaymentMethod(pm.id)}
                    className={cn(
                      'px-3 py-1.5 rounded-lg text-xs font-medium transition-colors',
                      filterPaymentMethod === pm.id
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-secondary hover:bg-secondary/80'
                    )}
                  >
                    {pm.shortName}
                  </button>
                ))}
              </div>
            </div>

            {/* Category Filter */}
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-2">Category</p>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setFilterCategory('')}
                  className={cn(
                    'px-3 py-1.5 rounded-lg text-xs font-medium transition-colors',
                    filterCategory === ''
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-secondary hover:bg-secondary/80'
                  )}
                >
                  All
                </button>
                {allCategories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setFilterCategory(cat.id)}
                    className={cn(
                      'px-3 py-1.5 rounded-lg text-xs font-medium transition-colors',
                      filterCategory === cat.id
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-secondary hover:bg-secondary/80'
                    )}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setScope('month');
                  setFilterType('all');
                  setFilterCategory('');
                  setFilterPaymentMethod('');
                }}
                className="text-xs font-medium text-destructive hover:underline"
              >
                Reset all filters
              </button>
            )}
          </div>
        )}
      </div>

      {/* Filtered Summary Strip + All-Time Totals */}
      <div className="space-y-2">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 md:gap-3">
          <div className="glass-card rounded-xl p-3">
            <p className="text-[11px] text-muted-foreground">
              {scope === 'all' ? 'All-Time Entries' : 'Month Entries'}
            </p>
            <p className="text-sm md:text-base font-bold tabular-nums">{filteredSummary.count}</p>
          </div>
          <div className="glass-card rounded-xl p-3">
            <p className="text-[11px] text-muted-foreground">Total Income</p>
            <p className="text-sm md:text-base font-bold text-income tabular-nums truncate">
              {formatMoney(filteredSummary.income)}
            </p>
          </div>
          <div className="glass-card rounded-xl p-3">
            <p className="text-[11px] text-muted-foreground">Total Expense</p>
            <p className="text-sm md:text-base font-bold text-expense tabular-nums truncate">
              {formatMoney(filteredSummary.expense)}
            </p>
          </div>
          <div className="glass-card rounded-xl p-3">
            <p className="text-[11px] text-muted-foreground">Net</p>
            <p
              className={cn(
                'text-sm md:text-base font-bold tabular-nums truncate',
                filteredSummary.net >= 0 ? 'text-income' : 'text-expense'
              )}
            >
              {formatMoney(filteredSummary.net)}
            </p>
          </div>
        </div>

        {scope === 'month' && overallStats.transactionCount > 0 && (
          <div className="px-3.5 py-2 rounded-xl bg-secondary/60 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>All-Time Totals ({overallStats.transactionCount} entries):</span>
            <div className="flex items-center gap-3 tabular-nums">
              <span className="text-income font-semibold">+{formatMoney(overallStats.totalIncome)}</span>
              <span className="text-expense font-semibold">-{formatMoney(overallStats.totalExpense)}</span>
              <span className="text-foreground font-semibold">Net {formatMoney(overallStats.netBalance)}</span>
            </div>
          </div>
        )}
      </div>

      {/* Transaction List */}
      <div className="glass-card rounded-2xl p-3.5 md:p-6">
        <TransactionList
          transactionsOverride={scope === 'all' ? allTransactions : undefined}
          showActions
          searchQuery={searchQuery}
          filterType={filterType}
          filterCategory={filterCategory}
          filterPaymentMethod={filterPaymentMethod}
          sortBy={sortBy}
        />
      </div>
    </div>
  );
}
