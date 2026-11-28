import { useState, useEffect } from 'react';
import { Target, Repeat, Plus, Trash2, Check, Pause, Play } from 'lucide-react';
import { toast } from 'sonner';
import { useApp } from '@/contexts/AppContext';
import { MonthSelector } from '@/components/common/MonthSelector';
import {
  getCategoriesByType,
  getCategoryById,
  getPaymentMethodById,
  PAYMENT_METHODS,
  PaymentMethodId,
} from '@/lib/categories';
import { RecurringFrequency } from '@/lib/db';
import { getCurrencySymbol, getTodayDateKey } from '@/lib/format';
import { cn } from '@/lib/utils';

export default function Budgets() {
  const {
    stats,
    budgetSettings,
    updateBudgetSettings,
    allCategories,
    preferences,
    formatMoney,
    recurringRules,
    addRecurringRule,
    updateRecurringRule,
    deleteRecurringRule,
    logDueRecurring,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'budgets' | 'recurring'>('budgets');
  const [monthlyInput, setMonthlyInput] = useState(
    budgetSettings.monthlyLimit > 0 ? String(budgetSettings.monthlyLimit) : ''
  );
  const [categoryInputs, setCategoryInputs] = useState<Record<string, string>>({});

  // Recurring form state
  const [showRecForm, setShowRecForm] = useState(false);
  const [recType, setRecType] = useState<'expense' | 'income'>('expense');
  const [recAmount, setRecAmount] = useState('');
  const [recCategory, setRecCategory] = useState('');
  const [recMethod, setRecMethod] = useState<PaymentMethodId>(preferences.defaultPaymentMethod);
  const [recFreq, setRecFreq] = useState<RecurringFrequency>('monthly');
  const [recDate, setRecDate] = useState(getTodayDateKey());
  const [recNote, setRecNote] = useState('');

  const currencySymbol = getCurrencySymbol(preferences.currency);
  const expenseCategories = getCategoriesByType('expense', allCategories);
  const recCategories = getCategoriesByType(recType, allCategories);

  useEffect(() => {
    setMonthlyInput(budgetSettings.monthlyLimit > 0 ? String(budgetSettings.monthlyLimit) : '');
    const mapped: Record<string, string> = {};
    for (const [key, val] of Object.entries(budgetSettings.categoryLimits)) {
      if (val > 0) mapped[key] = String(val);
    }
    setCategoryInputs(mapped);
  }, [budgetSettings]);

  const handleSaveBudgets = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedMonthly = parseFloat(monthlyInput);
    const monthlyLimit = Number.isFinite(parsedMonthly) && parsedMonthly > 0 ? parsedMonthly : 0;

    const categoryLimits: Record<string, number> = {};
    for (const [catId, rawVal] of Object.entries(categoryInputs)) {
      const parsed = parseFloat(rawVal);
      if (Number.isFinite(parsed) && parsed > 0) {
        categoryLimits[catId] = parsed;
      }
    }

    await updateBudgetSettings({ monthlyLimit, categoryLimits });
    toast.success('Budgets saved');
  };

  const handleAddRecurring = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountNum = parseFloat(recAmount);
    if (isNaN(amountNum) || amountNum <= 0) {
      toast.error('Enter a valid positive amount');
      return;
    }
    if (!recCategory) {
      toast.error('Select a category');
      return;
    }

    await addRecurringRule({
      type: recType,
      amount: amountNum,
      category: recCategory,
      paymentMethod: recMethod,
      note: recNote,
      frequency: recFreq,
      nextDueDate: recDate || getTodayDateKey(),
      active: true,
    });

    toast.success('Recurring schedule added');
    setShowRecForm(false);
    setRecAmount('');
    setRecCategory('');
    setRecNote('');
  };

  const monthlyPct =
    budgetSettings.monthlyLimit > 0
      ? (stats.totalExpense / budgetSettings.monthlyLimit) * 100
      : 0;

  return (
    <div className="space-y-5 md:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold">Budgets &amp; Recurring</h1>
          <p className="text-xs md:text-sm text-muted-foreground">
            Control spending caps and recurring bills
          </p>
        </div>
        {activeTab === 'budgets' && <MonthSelector />}
      </div>

      {/* Tabs */}
      <div className="flex gap-2 p-1 bg-secondary rounded-xl max-w-md">
        <button
          type="button"
          onClick={() => setActiveTab('budgets')}
          className={cn(
            'flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-colors min-h-[42px]',
            activeTab === 'budgets'
              ? 'bg-background shadow-sm text-foreground'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          <Target className="w-4 h-4" />
          Budgets
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('recurring')}
          className={cn(
            'flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-colors min-h-[42px]',
            activeTab === 'recurring'
              ? 'bg-background shadow-sm text-foreground'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          <Repeat className="w-4 h-4" />
          Recurring ({recurringRules.length})
        </button>
      </div>

      {activeTab === 'budgets' ? (
        <form onSubmit={handleSaveBudgets} className="space-y-5">
          {/* Overall Monthly Budget */}
          <div className="glass-card rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base md:text-lg font-semibold">Overall Monthly Limit</h2>
                <p className="text-xs text-muted-foreground">
                  Total target expense cap per month
                </p>
              </div>
              {budgetSettings.monthlyLimit > 0 && (
                <span
                  className={cn(
                    'text-xs font-semibold px-2.5 py-1 rounded-full',
                    monthlyPct >= 100
                      ? 'bg-expense/15 text-expense'
                      : monthlyPct >= 80
                        ? 'bg-chart-3/15 text-chart-3'
                        : 'bg-income/15 text-income'
                  )}
                >
                  {monthlyPct.toFixed(0)}% used
                </span>
              )}
            </div>

            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-lg font-semibold text-muted-foreground">
                {currencySymbol}
              </span>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="1"
                value={monthlyInput}
                onChange={(e) => setMonthlyInput(e.target.value)}
                placeholder="No monthly limit set"
                className="input-field pl-10 text-lg font-semibold tabular-nums"
              />
            </div>

            {budgetSettings.monthlyLimit > 0 && (
              <div className="space-y-2">
                <div className="h-2.5 rounded-full bg-secondary overflow-hidden">
                  <div
                    className={cn(
                      'h-full rounded-full transition-all duration-300',
                      monthlyPct >= 100
                        ? 'bg-expense'
                        : monthlyPct >= 80
                          ? 'bg-chart-3'
                          : 'bg-primary'
                    )}
                    style={{ width: `${Math.min(100, monthlyPct)}%` }}
                  />
                </div>
                <div className="flex justify-between text-xs text-muted-foreground tabular-nums">
                  <span>Spent: {formatMoney(stats.totalExpense)}</span>
                  <span>
                    {budgetSettings.monthlyLimit - stats.totalExpense >= 0
                      ? `Remaining: ${formatMoney(budgetSettings.monthlyLimit - stats.totalExpense)}`
                      : `Over by ${formatMoney(stats.totalExpense - budgetSettings.monthlyLimit)}`}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Category Limits */}
          <div className="glass-card rounded-2xl p-5 space-y-4">
            <div>
              <h2 className="text-base md:text-lg font-semibold">Category Limits</h2>
              <p className="text-xs text-muted-foreground">
                Optional monthly caps per expense category
              </p>
            </div>

            <div className="space-y-3">
              {expenseCategories.map((cat) => {
                const Icon = cat.icon;
                const spent = stats.categoryBreakdown[cat.id]?.total ?? 0;
                const savedLimit = budgetSettings.categoryLimits[cat.id] ?? 0;
                const pct = savedLimit > 0 ? (spent / savedLimit) * 100 : 0;

                return (
                  <div
                    key={cat.id}
                    className="p-3.5 rounded-xl bg-secondary/45 border border-border/50 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                          style={{ backgroundColor: `${cat.color}20` }}
                        >
                          <Icon className="w-4 h-4" style={{ color: cat.color }} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">{cat.name}</p>
                          <p className="text-xs text-muted-foreground tabular-nums">
                            Spent: {formatMoney(spent)}
                          </p>
                        </div>
                      </div>

                      <div className="relative w-32 sm:w-36 flex-shrink-0">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                          {currencySymbol}
                        </span>
                        <input
                          type="number"
                          inputMode="decimal"
                          min="0"
                          step="1"
                          value={categoryInputs[cat.id] ?? ''}
                          onChange={(e) =>
                            setCategoryInputs((prev) => ({
                              ...prev,
                              [cat.id]: e.target.value,
                            }))
                          }
                          placeholder="Limit"
                          aria-label={`${cat.name} budget limit`}
                          className="w-full pl-7 pr-2.5 py-2 rounded-lg bg-background border border-border/60 text-sm font-medium tabular-nums outline-none focus:border-primary"
                        />
                      </div>
                    </div>

                    {savedLimit > 0 && (
                      <div className="space-y-1">
                        <div className="h-1.5 rounded-full bg-secondary overflow-hidden">
                          <div
                            className={cn(
                              'h-full rounded-full transition-all',
                              pct >= 100
                                ? 'bg-expense'
                                : pct >= 85
                                  ? 'bg-chart-3'
                                  : 'bg-primary'
                            )}
                            style={{ width: `${Math.min(100, pct)}%` }}
                          />
                        </div>
                        <div className="flex justify-between text-[11px] text-muted-foreground tabular-nums">
                          <span>{pct.toFixed(0)}% of cap</span>
                          <span>
                            {savedLimit - spent >= 0
                              ? `${formatMoney(savedLimit - spent)} left`
                              : `${formatMoney(spent - savedLimit)} over`}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <button type="submit" className="btn-primary w-full">
              Save Budget Settings
            </button>
          </div>
        </form>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs md:text-sm text-muted-foreground">
              Bills, rent, salary, and subscriptions due for logging
            </p>
            <button
              type="button"
              onClick={() => setShowRecForm(!showRecForm)}
              className="btn-primary py-2 px-3.5 text-xs md:text-sm flex items-center gap-1.5 min-h-[40px]"
            >
              <Plus className="w-4 h-4" />
              New Schedule
            </button>
          </div>

          {showRecForm && (
            <form onSubmit={handleAddRecurring} className="glass-card rounded-2xl p-4 md:p-5 space-y-4">
              <div className="flex gap-2 p-1 bg-secondary rounded-xl">
                {(['expense', 'income'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      setRecType(t);
                      setRecCategory('');
                    }}
                    className={cn(
                      'flex-1 py-2 rounded-lg text-sm font-medium capitalize transition-colors',
                      recType === t ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'
                    )}
                  >
                    {t}
                  </button>
                ))}
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">Amount</label>
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    value={recAmount}
                    onChange={(e) => setRecAmount(e.target.value)}
                    placeholder={`${currencySymbol} 0`}
                    className="input-field py-2.5 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">Category</label>
                  <select
                    value={recCategory}
                    onChange={(e) => setRecCategory(e.target.value)}
                    className="input-field py-2.5 text-sm"
                    required
                  >
                    <option value="">Select category</option>
                    {recCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">Frequency</label>
                  <select
                    value={recFreq}
                    onChange={(e) => setRecFreq(e.target.value as RecurringFrequency)}
                    className="input-field py-2.5 text-sm"
                  >
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                    <option value="yearly">Yearly</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">Next Due Date</label>
                  <input
                    type="date"
                    value={recDate}
                    onChange={(e) => setRecDate(e.target.value)}
                    className="input-field py-2.5 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">Payment Method</label>
                  <select
                    value={recMethod}
                    onChange={(e) => setRecMethod(e.target.value as PaymentMethodId)}
                    className="input-field py-2.5 text-sm"
                  >
                    {PAYMENT_METHODS.map((pm) => (
                      <option key={pm.id} value={pm.id}>
                        {pm.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">Label / Note</label>
                  <input
                    type="text"
                    value={recNote}
                    onChange={(e) => setRecNote(e.target.value)}
                    placeholder="Rent, Netflix, Salary..."
                    className="input-field py-2.5 text-sm"
                  />
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowRecForm(false)}
                  className="btn-secondary flex-1 py-2.5 text-sm"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary flex-1 py-2.5 text-sm">
                  Save Schedule
                </button>
              </div>
            </form>
          )}

          {recurringRules.length === 0 ? (
            <div className="glass-card rounded-2xl p-8 text-center">
              <p className="text-sm text-muted-foreground">
                No recurring bills or income scheduled yet. Add one above or toggle &ldquo;Repeat this transaction&rdquo; when logging an entry.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {recurringRules.map((rule) => {
                const cat = getCategoryById(rule.category, allCategories);
                const pm = getPaymentMethodById(rule.paymentMethod);
                const Icon = cat?.icon;
                return (
                  <div
                    key={rule.id}
                    className={cn(
                      'glass-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3',
                      !rule.active && 'opacity-60'
                    )}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                        style={{ backgroundColor: `${cat?.color ?? 'hsl(var(--muted-foreground))'}20` }}
                      >
                        {Icon && <Icon className="w-5 h-5" style={{ color: cat?.color }} />}
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-sm truncate">
                          {rule.note || cat?.name || rule.category}
                        </p>
                        <p className="text-xs text-muted-foreground capitalize">
                          {rule.frequency} • Next: {rule.nextDueDate} • {pm.shortName}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-2">
                      <span
                        className={cn(
                          'font-bold tabular-nums text-sm mr-2',
                          rule.type === 'income' ? 'text-income' : 'text-expense'
                        )}
                      >
                        {rule.type === 'income' ? '+' : '-'}
                        {formatMoney(rule.amount)}
                      </span>

                      <button
                        type="button"
                        onClick={async () => {
                          await logDueRecurring(rule, false);
                          toast.success('Recurring entry logged');
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-primary/15 text-primary hover:bg-primary/25 text-xs font-semibold flex items-center gap-1"
                        title="Log this occurrence now"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Log
                      </button>

                      <button
                        type="button"
                        onClick={() => void updateRecurringRule({ ...rule, active: !rule.active })}
                        className="p-2 rounded-lg bg-secondary hover:bg-secondary/80"
                        aria-label={rule.active ? 'Pause schedule' : 'Resume schedule'}
                        title={rule.active ? 'Pause' : 'Resume'}
                      >
                        {rule.active ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                      </button>

                      <button
                        type="button"
                        onClick={async () => {
                          await deleteRecurringRule(rule.id);
                          toast.success('Schedule removed');
                        }}
                        className="p-2 rounded-lg bg-destructive/10 text-destructive hover:bg-destructive/20"
                        aria-label="Delete schedule"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
