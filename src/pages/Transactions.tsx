import { useState } from 'react';
import { Search, Filter } from 'lucide-react';
import { TransactionList } from '@/components/transactions/TransactionList';
import { MonthSelector } from '@/components/common/MonthSelector';
import { getCategoriesByType } from '@/lib/categories';
import { cn } from '@/lib/utils';

export default function Transactions() {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'income' | 'expense'>('all');
  const [filterCategory, setFilterCategory] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const allCategories = [...getCategoriesByType('expense'), ...getCategoriesByType('income')];
  const uniqueCategories = Array.from(new Map(allCategories.map(c => [c.id, c])).values());

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Transactions</h1>
          <p className="text-sm text-muted-foreground">Your complete history</p>
        </div>
        <MonthSelector />
      </div>

      {/* Search and Filter */}
      <div className="space-y-4">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search transactions..."
              className="input-field pl-10"
            />
          </div>
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={cn(
              'p-3 rounded-xl transition-all duration-200',
              showFilters ? 'bg-primary text-primary-foreground' : 'bg-secondary hover:bg-secondary/80'
            )}
          >
            <Filter className="w-5 h-5" />
          </button>
        </div>

        {/* Filter Options */}
        {showFilters && (
          <div className="glass-card rounded-xl p-4 space-y-4 animate-fade-in">
            {/* Type Filter */}
            <div>
              <p className="text-sm font-medium text-muted-foreground mb-2">Type</p>
              <div className="flex gap-2">
                {(['all', 'income', 'expense'] as const).map((type) => (
                  <button
                    key={type}
                    onClick={() => setFilterType(type)}
                    className={cn(
                      'px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200',
                      filterType === type
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-secondary hover:bg-secondary/80'
                    )}
                  >
                    {type.charAt(0).toUpperCase() + type.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            {/* Category Filter */}
            <div>
              <p className="text-sm font-medium text-muted-foreground mb-2">Category</p>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => setFilterCategory('')}
                  className={cn(
                    'px-3 py-1.5 rounded-lg text-sm font-medium transition-all duration-200',
                    filterCategory === ''
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-secondary hover:bg-secondary/80'
                  )}
                >
                  All
                </button>
                {uniqueCategories.map((cat) => (
                  <button
                    key={cat.id}
                    onClick={() => setFilterCategory(cat.id)}
                    className={cn(
                      'px-3 py-1.5 rounded-lg text-sm font-medium transition-all duration-200',
                      filterCategory === cat.id
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-secondary hover:bg-secondary/80'
                    )}
                  >
                    {cat.name.split(' ')[0]}
                  </button>
                ))}
              </div>
            </div>

            {/* Clear Filters */}
            {(filterType !== 'all' || filterCategory) && (
              <button
                onClick={() => {
                  setFilterType('all');
                  setFilterCategory('');
                }}
                className="text-sm text-destructive hover:underline"
              >
                Clear filters
              </button>
            )}
          </div>
        )}
      </div>

      {/* Transaction List */}
      <div className="glass-card rounded-2xl p-4 md:p-6">
        <TransactionList
          showActions
          searchQuery={searchQuery}
          filterType={filterType}
          filterCategory={filterCategory}
        />
      </div>
    </div>
  );
}
