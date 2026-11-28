import { useState, useEffect, useMemo } from 'react';
import { X, TrendingUp, TrendingDown, Repeat, Sparkles } from 'lucide-react';
import { format, subDays } from 'date-fns';
import { toast } from 'sonner';
import { useApp } from '@/contexts/AppContext';
import {
  getCategoriesByType,
  getCategoryById,
  PAYMENT_METHODS,
  PaymentMethodId,
} from '@/lib/categories';
import { RecurringFrequency } from '@/lib/db';
import { advanceNextDueDate } from '@/lib/finance';
import {
  CURRENCIES,
  CurrencyCode,
  PRIMARY_SALARY_CURRENCIES,
  formatCurrency,
  getCurrencySymbol,
  getDefaultExchangeRate,
  getTodayDateKey,
} from '@/lib/format';
import { cn } from '@/lib/utils';

const QUICK_AMOUNTS = [100, 250, 500, 1000];

export function AddTransactionModal() {
  const {
    showAddModal,
    setShowAddModal,
    addTransaction,
    updateTransaction,
    addRecurringRule,
    editingTransaction,
    setEditingTransaction,
    prefillTransaction,
    setPrefillTransaction,
    allCategories,
    allTransactions,
    preferences,
    fxSnapshot,
    convertMoney,
    setSelectedMonth,
  } = useApp();

  const [type, setType] = useState<'income' | 'expense'>('expense');
  const [amount, setAmount] = useState('');
  const [entryCurrency, setEntryCurrency] = useState<CurrencyCode>(preferences.currency);
  const [category, setCategory] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodId>(preferences.defaultPaymentMethod);
  const [note, setNote] = useState('');
  const [date, setDate] = useState(getTodayDateKey());
  const [isRecurring, setIsRecurring] = useState(false);
  const [frequency, setFrequency] = useState<RecurringFrequency>('monthly');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const currencySymbol = getCurrencySymbol(entryCurrency);
  const todayStr = getTodayDateKey();
  const yesterdayStr = format(subDays(new Date(), 1), 'yyyy-MM-dd');

  useEffect(() => {
    if (!showAddModal) return;

    setEntryCurrency(preferences.currency);
    if (editingTransaction) {
      setType(editingTransaction.type);
      setAmount(editingTransaction.amount.toString());
      setCategory(editingTransaction.category);
      setPaymentMethod(editingTransaction.paymentMethod ?? preferences.defaultPaymentMethod);
      setNote(editingTransaction.note);
      setDate(editingTransaction.date);
      setIsRecurring(false);
      setError('');
    } else if (prefillTransaction) {
      setType(prefillTransaction.type ?? 'expense');
      setAmount(prefillTransaction.amount ? prefillTransaction.amount.toString() : '');
      setCategory(prefillTransaction.category ?? '');
      setPaymentMethod(prefillTransaction.paymentMethod ?? preferences.defaultPaymentMethod);
      setNote(prefillTransaction.note ?? '');
      setDate(prefillTransaction.date ?? getTodayDateKey());
      setIsRecurring(false);
      setError('');
    } else {
      setType('expense');
      setAmount('');
      setCategory('');
      setPaymentMethod(preferences.defaultPaymentMethod);
      setNote('');
      setDate(getTodayDateKey());
      setIsRecurring(false);
      setFrequency('monthly');
      setError('');
    }
  }, [showAddModal, editingTransaction, prefillTransaction, preferences.defaultPaymentMethod, preferences.currency]);

  const filteredCategories = useMemo(
    () => getCategoriesByType(type, allCategories),
    [type, allCategories]
  );

  const recentTemplates = useMemo(() => {
    if (editingTransaction) return [];
    const seen = new Set<string>();
    const templates: Array<{
      key: string;
      type: 'income' | 'expense';
      category: string;
      paymentMethod: PaymentMethodId;
      amount: number;
      note: string;
    }> = [];

    for (const tx of allTransactions) {
      const key = `${tx.type}|${tx.category}|${tx.note.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      templates.push({
        key,
        type: tx.type,
        category: tx.category,
        paymentMethod: tx.paymentMethod ?? 'upi',
        amount: tx.amount,
        note: tx.note,
      });
      if (templates.length >= 4) break;
    }
    return templates;
  }, [allTransactions, editingTransaction]);

  const handleTypeChange = (nextType: 'income' | 'expense') => {
    setType(nextType);
    const validForNext = getCategoriesByType(nextType, allCategories);
    if (category && !validForNext.some((c) => c.id === category)) {
      setCategory('');
    }
  };

  const handleQuickAmount = (increment: number) => {
    const current = parseFloat(amount) || 0;
    setAmount(String(current + increment));
  };

  const handleClose = () => {
    setShowAddModal(false);
    setEditingTransaction(null);
    setPrefillTransaction(null);
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const amountNum = parseFloat(amount);
    if (isNaN(amountNum) || amountNum <= 0) {
      setError('Please enter a valid positive amount');
      return;
    }

    if (!category) {
      setError('Please select a category');
      return;
    }

    if (!date) {
      setError('Please select a date');
      return;
    }

    setLoading(true);

    const isForeignEntry = entryCurrency !== preferences.currency;
    const convertedAmount = isForeignEntry
      ? Number(convertMoney(amountNum, entryCurrency, preferences.currency).toFixed(2))
      : amountNum;
    const noteWithFx =
      isForeignEntry && !note.includes(entryCurrency)
        ? `${note ? `${note.trim()} ` : ''}(${formatCurrency(amountNum, entryCurrency)})`
        : note;

    try {
      if (editingTransaction) {
        const updated = await updateTransaction({
          ...editingTransaction,
          type,
          amount: convertedAmount,
          category,
          paymentMethod,
          note: noteWithFx,
          date,
        });
        setSelectedMonth(updated.month);
        toast.success('Transaction updated');
      } else {
        const created = await addTransaction({
          type,
          amount: convertedAmount,
          category,
          paymentMethod,
          note: noteWithFx,
          date,
        });

        if (isRecurring) {
          await addRecurringRule({
            type,
            amount: convertedAmount,
            category,
            paymentMethod,
            note: noteWithFx,
            frequency,
            nextDueDate: advanceNextDueDate(date, frequency),
            active: true,
          });
          toast.success('Transaction & recurring schedule saved');
        } else {
          toast.success('Transaction added');
        }
        setSelectedMonth(created.month);
      }
      handleClose();
    } catch {
      setError('Failed to save transaction');
    } finally {
      setLoading(false);
    }
  };

  if (!showAddModal) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-slate-900/35 backdrop-blur-sm"
        onClick={handleClose}
      />

      {/* Bottom Sheet / Modal */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label={editingTransaction ? 'Edit Transaction' : 'Add Transaction'}
        className="relative w-full max-w-lg bg-card rounded-t-3xl md:rounded-3xl p-5 md:p-6 animate-slide-in-bottom max-h-[92dvh] overflow-y-auto safe-area-pb border-t md:border border-border"
      >
        {/* Drag handle on mobile */}
        <div className="w-10 h-1 rounded-full bg-muted-foreground/30 mx-auto mb-4 md:hidden" />

        <div className="flex items-center justify-between mb-5">
          <h2 className="text-xl font-bold">
            {editingTransaction ? 'Edit Transaction' : 'Add Transaction'}
          </h2>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close"
            className="p-2 rounded-full hover:bg-secondary transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Recent Quick Templates */}
        {recentTemplates.length > 0 && (
          <div className="mb-5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground mb-2">
              <Sparkles className="w-3.5 h-3.5 text-primary" />
              Quick fill from recent
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {recentTemplates.map((tpl) => {
                const cat = getCategoryById(tpl.category, allCategories);
                return (
                  <button
                    key={tpl.key}
                    type="button"
                    onClick={() => {
                      setType(tpl.type);
                      setCategory(tpl.category);
                      setPaymentMethod(tpl.paymentMethod);
                      setAmount(String(tpl.amount));
                      setNote(tpl.note);
                    }}
                    className="flex-shrink-0 px-3 py-1.5 rounded-xl bg-secondary hover:bg-secondary/80 text-xs font-medium transition-colors border border-border/50"
                  >
                    {tpl.note || cat?.name || tpl.category} ({currencySymbol}{tpl.amount})
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Type Toggle */}
          <div className="flex gap-2 p-1 bg-secondary rounded-xl">
            <button
              type="button"
              onClick={() => handleTypeChange('expense')}
              className={cn(
                'flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg font-medium transition-all duration-150 min-h-[44px]',
                type === 'expense'
                  ? 'bg-expense text-expense-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <TrendingDown className="w-4 h-4" />
              Expense
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange('income')}
              className={cn(
                'flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg font-medium transition-all duration-150 min-h-[44px]',
                type === 'income'
                  ? 'bg-income text-income-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <TrendingUp className="w-4 h-4" />
              Income
            </button>
          </div>

          {/* Amount & Entry Currency */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-muted-foreground">Amount</label>
              <div className="flex items-center gap-2">
                <select
                  aria-label="Entry currency"
                  value={entryCurrency}
                  onChange={(e) => setEntryCurrency(e.target.value as CurrencyCode)}
                  className="px-2.5 py-1 rounded-lg bg-secondary border border-border text-xs font-semibold outline-none focus:border-primary"
                >
                  {PRIMARY_SALARY_CURRENCIES.map((code) => (
                    <option key={code} value={code}>
                      {code} ({CURRENCIES[code].symbol})
                    </option>
                  ))}
                  {Object.values(CURRENCIES)
                    .filter((c) => !PRIMARY_SALARY_CURRENCIES.includes(c.code))
                    .map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code} ({c.symbol})
                      </option>
                    ))}
                </select>
                {amount && (
                  <button
                    type="button"
                    onClick={() => setAmount('')}
                    className="text-xs text-muted-foreground hover:text-foreground"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xl font-semibold text-muted-foreground">
                {currencySymbol}
              </span>
              <input
                type="number"
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0"
                step="0.01"
                min="0"
                className="input-field pl-11 text-2xl font-bold tabular-nums"
              />
            </div>
            {entryCurrency !== preferences.currency && parseFloat(amount) > 0 && (
              <p className="mt-2 text-xs font-medium text-primary tabular-nums">
                Converts to{' '}
                {formatCurrency(
                  convertMoney(parseFloat(amount), entryCurrency, preferences.currency),
                  preferences.currency
                )}{' '}
                (1 {entryCurrency} ={' '}
                {getDefaultExchangeRate(entryCurrency, preferences.currency, fxSnapshot.ratesToInr)}{' '}
                {preferences.currency})
              </p>
            )}
            <div className="flex flex-wrap gap-2 mt-2.5">
              {QUICK_AMOUNTS.map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => handleQuickAmount(val)}
                  className="px-3 py-1.5 rounded-lg bg-secondary/80 hover:bg-secondary text-xs font-semibold tabular-nums transition-colors"
                >
                  +{currencySymbol}{val}
                </button>
              ))}
            </div>
          </div>

          {/* Category */}
          <div>
            <label className="block text-sm font-medium text-muted-foreground mb-2">
              Category
            </label>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-52 overflow-y-auto pr-1">
              {filteredCategories.map((cat) => {
                const Icon = cat.icon;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    className={cn(
                      'flex flex-col items-center justify-center gap-1.5 p-2.5 rounded-xl border-2 transition-all duration-150 min-h-[68px]',
                      category === cat.id
                        ? 'border-primary bg-primary/10'
                        : 'border-transparent bg-secondary/70 hover:border-border'
                    )}
                  >
                    <Icon className="w-5 h-5 flex-shrink-0" style={{ color: cat.color }} />
                    <span className="text-[11px] font-medium text-center leading-tight line-clamp-2">
                      {cat.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Payment Method */}
          <div>
            <label className="block text-sm font-medium text-muted-foreground mb-2">
              Payment Method
            </label>
            <div className="flex flex-wrap gap-2">
              {PAYMENT_METHODS.map((pm) => {
                const Icon = pm.icon;
                return (
                  <button
                    key={pm.id}
                    type="button"
                    onClick={() => setPaymentMethod(pm.id)}
                    className={cn(
                      'flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border transition-all min-h-[38px]',
                      paymentMethod === pm.id
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-transparent bg-secondary/70 text-muted-foreground hover:text-foreground'
                    )}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {pm.shortName}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Date */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-muted-foreground">Date</label>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setDate(todayStr)}
                  className={cn(
                    'px-2.5 py-1 rounded-lg text-xs font-medium transition-colors',
                    date === todayStr ? 'bg-primary text-primary-foreground' : 'bg-secondary hover:bg-secondary/80'
                  )}
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => setDate(yesterdayStr)}
                  className={cn(
                    'px-2.5 py-1 rounded-lg text-xs font-medium transition-colors',
                    date === yesterdayStr ? 'bg-primary text-primary-foreground' : 'bg-secondary hover:bg-secondary/80'
                  )}
                >
                  Yesterday
                </button>
              </div>
            </div>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="input-field"
            />
          </div>

          {/* Note */}
          <div>
            <label className="block text-sm font-medium text-muted-foreground mb-2">
              Note (optional)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Coffee, groceries, rent..."
              className="input-field"
              maxLength={120}
            />
          </div>

          {/* Recurring Option (new transactions only) */}
          {!editingTransaction && (
            <div className="p-3.5 rounded-xl bg-secondary/50 border border-border/60 space-y-3">
              <label className="flex items-center justify-between cursor-pointer">
                <span className="flex items-center gap-2 text-sm font-medium">
                  <Repeat className="w-4 h-4 text-primary" />
                  Repeat this transaction
                </span>
                <input
                  type="checkbox"
                  checked={isRecurring}
                  onChange={(e) => setIsRecurring(e.target.checked)}
                  className="w-4 h-4 accent-primary rounded"
                />
              </label>

              {isRecurring && (
                <div className="flex gap-2">
                  {(['weekly', 'monthly', 'yearly'] as const).map((freq) => (
                    <button
                      key={freq}
                      type="button"
                      onClick={() => setFrequency(freq)}
                      className={cn(
                        'flex-1 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors',
                        frequency === freq
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-background text-muted-foreground hover:text-foreground'
                      )}
                    >
                      {freq}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Error */}
          {error && (
            <p className="text-sm text-destructive bg-destructive/10 p-3 rounded-xl">{error}</p>
          )}

          {/* Submit */}
          <button
            type="submit"
            disabled={loading}
            className="btn-primary w-full text-base font-semibold"
          >
            {loading ? 'Saving...' : editingTransaction ? 'Update Transaction' : 'Save Transaction'}
          </button>
        </form>
      </div>
    </div>
  );
}
