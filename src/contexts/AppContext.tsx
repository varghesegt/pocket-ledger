import React, { createContext, useContext, useState, useCallback, useEffect, ReactNode } from 'react';
import { toast } from 'sonner';
import {
  Transaction,
  BudgetSettings,
  UserPreferences,
  RecurringRule,
  getFxRatesCache,
  saveFxRatesCache,
} from '@/lib/db';
import { Category, CustomCategoryDef } from '@/lib/categories';
import { useTransactions, MonthlyStats, OverallStats, InsightItem } from '@/hooks/useTransactions';
import { useTheme, Theme } from '@/hooks/useTheme';
import { CurrencyCode, formatCurrency, getCurrentMonthKey } from '@/lib/format';
import {
  convertBetweenCurrencies,
  createDefaultFxSnapshot,
  fetchLiveFxRates,
  FX_STALE_MS,
  FxRatesSnapshot,
  isFxSnapshotStale,
} from '@/lib/fx';

interface AppContextType {
  transactions: Transaction[];
  prevMonthTransactions: Transaction[];
  allTransactions: Transaction[];
  loading: boolean;
  error: string | null;
  stats: MonthlyStats;
  overallStats: OverallStats;
  insights: InsightItem[];
  currentMonth: string;
  selectedMonth: string;
  setSelectedMonth: (month: string) => void;
  availableMonths: string[];
  preferences: UserPreferences;
  updatePreferences: (patch: Partial<UserPreferences>) => Promise<void>;
  formatMoney: (amount: number, options?: { compact?: boolean; showSign?: boolean; forceVisible?: boolean }) => string;
  fxSnapshot: FxRatesSnapshot;
  fxRefreshing: boolean;
  refreshFxRates: (manual?: boolean) => Promise<void>;
  convertMoney: (amount: number, from: CurrencyCode, to: CurrencyCode) => number;
  budgetSettings: BudgetSettings;
  updateBudgetSettings: (next: BudgetSettings) => Promise<void>;
  customCategoryDefs: CustomCategoryDef[];
  allCategories: Category[];
  addCustomCategory: (def: Omit<CustomCategoryDef, 'id'>) => Promise<string>;
  deleteCustomCategory: (id: string) => Promise<void>;
  recurringRules: RecurringRule[];
  dueRecurring: RecurringRule[];
  addRecurringRule: (rule: Omit<RecurringRule, 'id' | 'createdAt'>) => Promise<RecurringRule>;
  updateRecurringRule: (rule: RecurringRule) => Promise<RecurringRule>;
  deleteRecurringRule: (id: string) => Promise<void>;
  logDueRecurring: (rule: RecurringRule, skip?: boolean) => Promise<void>;
  addTransaction: (data: Omit<Transaction, 'id' | 'month' | 'createdAt'>) => Promise<Transaction>;
  updateTransaction: (transaction: Transaction) => Promise<Transaction>;
  deleteTransaction: (id: string) => Promise<void>;
  restoreTransaction: (transaction: Transaction) => Promise<Transaction>;
  refresh: () => Promise<void>;
  theme: Theme;
  setTheme: (theme: Theme) => void;
  showAddModal: boolean;
  setShowAddModal: (show: boolean) => void;
  editingTransaction: Transaction | null;
  setEditingTransaction: (transaction: Transaction | null) => void;
  prefillTransaction: Partial<Omit<Transaction, 'id' | 'month' | 'createdAt'>> | null;
  setPrefillTransaction: (prefill: Partial<Omit<Transaction, 'id' | 'month' | 'createdAt'>> | null) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: ReactNode }) {
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthKey);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [prefillTransaction, setPrefillTransaction] =
    useState<Partial<Omit<Transaction, 'id' | 'month' | 'createdAt'>> | null>(null);
  const [fxSnapshot, setFxSnapshot] = useState<FxRatesSnapshot>(createDefaultFxSnapshot);
  const [fxRefreshing, setFxRefreshing] = useState(false);

  const { theme, setTheme } = useTheme();
  const txState = useTransactions(selectedMonth);

  const refreshFxRates = useCallback(async (manual = false) => {
    setFxRefreshing(true);
    try {
      const live = await fetchLiveFxRates();
      setFxSnapshot(live);
      await saveFxRatesCache(live);
      if (manual) {
        toast.success('Exchange rates updated to latest market INR values');
      }
    } catch {
      if (manual) {
        toast.error('Offline or FX API unreachable — using cached INR rates');
      }
    } finally {
      setFxRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    getFxRatesCache()
      .then((cached) => {
        if (!active) return;
        if (cached && cached.ratesToInr) {
          setFxSnapshot({
            ...cached,
            source: cached.source === 'live' ? 'cached' : cached.source,
          });
        }
        if (isFxSnapshotStale(cached)) {
          void refreshFxRates(false);
        }
      })
      .catch(() => {
        if (active) {
          void refreshFxRates(false);
        }
      });

    const intervalId = window.setInterval(() => {
      void refreshFxRates(false);
    }, FX_STALE_MS);

    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [refreshFxRates]);

  const convertMoney = useCallback(
    (amount: number, from: CurrencyCode, to: CurrencyCode) => {
      return convertBetweenCurrencies(amount, from, to, fxSnapshot.ratesToInr);
    },
    [fxSnapshot.ratesToInr]
  );

  const formatMoney = useCallback(
    (amount: number, options?: { compact?: boolean; showSign?: boolean; forceVisible?: boolean }) => {
      return formatCurrency(amount, txState.preferences.currency, {
        compact: options?.compact,
        showSign: options?.showSign,
        hide: options?.forceVisible ? false : txState.preferences.hideBalances,
      });
    },
    [txState.preferences.currency, txState.preferences.hideBalances]
  );

  return (
    <AppContext.Provider
      value={{
        ...txState,
        selectedMonth,
        setSelectedMonth,
        formatMoney,
        fxSnapshot,
        fxRefreshing,
        refreshFxRates,
        convertMoney,
        theme,
        setTheme,
        showAddModal,
        setShowAddModal,
        editingTransaction,
        setEditingTransaction,
        prefillTransaction,
        setPrefillTransaction,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
}
