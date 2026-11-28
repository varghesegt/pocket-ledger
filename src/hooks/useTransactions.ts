import { useState, useEffect, useCallback, useMemo } from 'react';
import { format, subMonths } from 'date-fns';
import {
  Transaction,
  BudgetSettings,
  UserPreferences,
  RecurringRule,
  DEFAULT_PREFERENCES,
  DEFAULT_BUDGET_SETTINGS,
  getAllTransactions,
  getAllRecurringRules,
  getUserPreferences,
  getBudgetSettings,
  getCustomCategories,
  saveUserPreferences,
  saveBudgetSettings,
  saveCustomCategories,
  addTransaction as dbAddTransaction,
  updateTransaction as dbUpdateTransaction,
  restoreTransaction as dbRestoreTransaction,
  deleteTransaction as dbDeleteTransaction,
  addRecurringRule as dbAddRecurringRule,
  updateRecurringRule as dbUpdateRecurringRule,
  deleteRecurringRule as dbDeleteRecurringRule,
} from '@/lib/db';
import { Category, CustomCategoryDef, resolveCategories } from '@/lib/categories';
import {
  computeMonthlyStats,
  computeOverallStats,
  computeDueRecurring,
  advanceNextDueDate,
  generateInsights,
  InsightItem,
  MonthlyStats,
  OverallStats,
} from '@/lib/finance';
import { getCurrentMonthKey, getTodayDateKey, parseMonthKey } from '@/lib/format';

export type { MonthlyStats, OverallStats, InsightItem };

export function useTransactions(selectedMonth?: string) {
  const [allTransactions, setAllTransactions] = useState<Transaction[]>([]);
  const [recurringRules, setRecurringRules] = useState<RecurringRule[]>([]);
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [budgetSettings, setBudgetSettings] = useState<BudgetSettings>(DEFAULT_BUDGET_SETTINGS);
  const [customCategoryDefs, setCustomCategoryDefs] = useState<CustomCategoryDef[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const currentMonth = useMemo(() => {
    return selectedMonth || getCurrentMonthKey();
  }, [selectedMonth]);

  const previousMonth = useMemo(() => {
    return format(subMonths(parseMonthKey(currentMonth), 1), 'yyyy-MM');
  }, [currentMonth]);

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      const [allData, rules, prefs, budgets, customCats] = await Promise.all([
        getAllTransactions(),
        getAllRecurringRules(),
        getUserPreferences(),
        getBudgetSettings(),
        getCustomCategories(),
      ]);

      const sorted = [...allData].sort((a, b) => {
        const dateCmp = b.date.localeCompare(a.date);
        return dateCmp !== 0 ? dateCmp : b.createdAt.localeCompare(a.createdAt);
      });

      setAllTransactions(sorted);
      setRecurringRules(rules.sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate)));
      setPreferences(prefs);
      setBudgetSettings(budgets);
      setCustomCategoryDefs(customCats);
      setError(null);
    } catch (err) {
      setError('Failed to load ledger data');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const transactions = useMemo(
    () => allTransactions.filter((t) => t.month === currentMonth),
    [allTransactions, currentMonth]
  );

  const prevMonthTransactions = useMemo(
    () => allTransactions.filter((t) => t.month === previousMonth),
    [allTransactions, previousMonth]
  );

  const allCategories: Category[] = useMemo(
    () => resolveCategories(customCategoryDefs),
    [customCategoryDefs]
  );

  const addTransaction = useCallback(
    async (data: Omit<Transaction, 'id' | 'month' | 'createdAt'>) => {
      try {
        const newTransaction = await dbAddTransaction(data);
        await loadAll();
        return newTransaction;
      } catch (err) {
        setError('Failed to add transaction');
        throw err;
      }
    },
    [loadAll]
  );

  const updateTransaction = useCallback(
    async (transaction: Transaction) => {
      try {
        const updated = await dbUpdateTransaction(transaction);
        await loadAll();
        return updated;
      } catch (err) {
        setError('Failed to update transaction');
        throw err;
      }
    },
    [loadAll]
  );

  const deleteTransaction = useCallback(
    async (id: string) => {
      try {
        await dbDeleteTransaction(id);
        await loadAll();
      } catch (err) {
        setError('Failed to delete transaction');
        throw err;
      }
    },
    [loadAll]
  );

  const restoreTransaction = useCallback(
    async (transaction: Transaction) => {
      try {
        const restored = await dbRestoreTransaction(transaction);
        await loadAll();
        return restored;
      } catch (err) {
        setError('Failed to restore transaction');
        throw err;
      }
    },
    [loadAll]
  );

  const updatePreferences = useCallback(
    async (patch: Partial<UserPreferences>) => {
      const next = { ...preferences, ...patch };
      setPreferences(next);
      await saveUserPreferences(next);
    },
    [preferences]
  );

  const updateBudgetSettings = useCallback(
    async (next: BudgetSettings) => {
      setBudgetSettings(next);
      await saveBudgetSettings(next);
    },
    []
  );

  const addCustomCategory = useCallback(
    async (def: Omit<CustomCategoryDef, 'id'>) => {
      const slug = def.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      const id = `custom-${slug || 'cat'}-${Date.now().toString(36)}`;
      const next = [...customCategoryDefs, { ...def, id }];
      setCustomCategoryDefs(next);
      await saveCustomCategories(next);
      return id;
    },
    [customCategoryDefs]
  );

  const deleteCustomCategory = useCallback(
    async (id: string) => {
      const next = customCategoryDefs.filter((c) => c.id !== id);
      setCustomCategoryDefs(next);
      await saveCustomCategories(next);
    },
    [customCategoryDefs]
  );

  const addRecurringRule = useCallback(
    async (rule: Omit<RecurringRule, 'id' | 'createdAt'>) => {
      const created = await dbAddRecurringRule(rule);
      await loadAll();
      return created;
    },
    [loadAll]
  );

  const updateRecurringRule = useCallback(
    async (rule: RecurringRule) => {
      const updated = await dbUpdateRecurringRule(rule);
      await loadAll();
      return updated;
    },
    [loadAll]
  );

  const deleteRecurringRule = useCallback(
    async (id: string) => {
      await dbDeleteRecurringRule(id);
      await loadAll();
    },
    [loadAll]
  );

  const logDueRecurring = useCallback(
    async (rule: RecurringRule, skip = false) => {
      if (!skip) {
        await dbAddTransaction({
          type: rule.type,
          amount: rule.amount,
          category: rule.category,
          paymentMethod: rule.paymentMethod,
          note: rule.note || 'Recurring entry',
          date: rule.nextDueDate,
          recurringId: rule.id,
        });
      }
      const nextDueDate = advanceNextDueDate(rule.nextDueDate, rule.frequency);
      await dbUpdateRecurringRule({ ...rule, nextDueDate });
      await loadAll();
    },
    [loadAll]
  );

  const dueRecurring = useMemo(
    () => computeDueRecurring(recurringRules, getTodayDateKey()),
    [recurringRules]
  );

  const stats: MonthlyStats = useMemo(
    () => computeMonthlyStats(transactions, prevMonthTransactions, currentMonth),
    [transactions, prevMonthTransactions, currentMonth]
  );

  const overallStats: OverallStats = useMemo(
    () => computeOverallStats(allTransactions),
    [allTransactions]
  );

  const insights: InsightItem[] = useMemo(
    () =>
      generateInsights(
        stats,
        budgetSettings,
        allCategories,
        preferences.currency,
        preferences.hideBalances
      ),
    [stats, budgetSettings, allCategories, preferences.currency, preferences.hideBalances]
  );

  const availableMonths = useMemo(() => {
    const months = new Set<string>([getCurrentMonthKey()]);
    allTransactions.forEach((t) => months.add(t.month));
    return Array.from(months).sort().reverse();
  }, [allTransactions]);

  return {
    transactions,
    prevMonthTransactions,
    allTransactions,
    loading,
    error,
    stats,
    overallStats,
    insights,
    currentMonth,
    availableMonths,
    preferences,
    updatePreferences,
    budgetSettings,
    updateBudgetSettings,
    customCategoryDefs,
    allCategories,
    addCustomCategory,
    deleteCustomCategory,
    recurringRules,
    dueRecurring,
    addRecurringRule,
    updateRecurringRule,
    deleteRecurringRule,
    logDueRecurring,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    restoreTransaction,
    refresh: loadAll,
  };
}
