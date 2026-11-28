import { openDB, DBSchema, IDBPDatabase } from 'idb';
import { CurrencyCode, getMonthFromDate } from '@/lib/format';
import { CustomCategoryDef, PaymentMethodId } from '@/lib/categories';
import type { EducationLoanInput } from '@/lib/loan';
import type { FxRatesSnapshot } from '@/lib/fx';

export interface Transaction {
  id: string;
  type: 'income' | 'expense';
  amount: number;
  category: string;
  paymentMethod?: PaymentMethodId;
  note: string;
  date: string;
  month: string;
  recurringId?: string;
  createdAt: string;
}

export type RecurringFrequency = 'weekly' | 'monthly' | 'yearly';

export interface RecurringRule {
  id: string;
  type: 'income' | 'expense';
  amount: number;
  category: string;
  paymentMethod: PaymentMethodId;
  note: string;
  frequency: RecurringFrequency;
  nextDueDate: string; // YYYY-MM-DD
  active: boolean;
  createdAt: string;
}

export interface BudgetSettings {
  monthlyLimit: number;
  categoryLimits: Record<string, number>;
}

export interface UserPreferences {
  currency: CurrencyCode;
  defaultPaymentMethod: PaymentMethodId;
  hideBalances: boolean;
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  currency: 'INR',
  defaultPaymentMethod: 'upi',
  hideBalances: false,
};

export const DEFAULT_BUDGET_SETTINGS: BudgetSettings = {
  monthlyLimit: 0,
  categoryLimits: {},
};

interface FinanceDB extends DBSchema {
  transactions: {
    key: string;
    value: Transaction;
    indexes: {
      'by-month': string;
      'by-date': string;
      'by-type': string;
      'by-category': string;
    };
  };
  settings: {
    key: string;
    value: {
      key: string;
      value: unknown;
    };
  };
  recurring: {
    key: string;
    value: RecurringRule;
    indexes: {
      'by-next-due': string;
    };
  };
}

const DB_NAME = 'myfinance-vault';
const DB_VERSION = 2;

let dbPromise: Promise<IDBPDatabase<FinanceDB>> | null = null;

export async function getDB(): Promise<IDBPDatabase<FinanceDB>> {
  if (!dbPromise) {
    dbPromise = openDB<FinanceDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('transactions')) {
          const txStore = db.createObjectStore('transactions', { keyPath: 'id' });
          txStore.createIndex('by-month', 'month');
          txStore.createIndex('by-date', 'date');
          txStore.createIndex('by-type', 'type');
          txStore.createIndex('by-category', 'category');
        }

        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'key' });
        }

        if (!db.objectStoreNames.contains('recurring')) {
          const recStore = db.createObjectStore('recurring', { keyPath: 'id' });
          recStore.createIndex('by-next-due', 'nextDueDate');
        }
      },
    });
  }
  return dbPromise;
}

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

// Transaction operations
export async function addTransaction(
  transaction: Omit<Transaction, 'id' | 'month' | 'createdAt'>
): Promise<Transaction> {
  const db = await getDB();
  const id = createId();
  const month = getMonthFromDate(transaction.date);

  const newTransaction: Transaction = {
    ...transaction,
    paymentMethod: transaction.paymentMethod ?? 'upi',
    note: transaction.note.trim(),
    id,
    month,
    createdAt: new Date().toISOString(),
  };

  await db.put('transactions', newTransaction);
  return newTransaction;
}

export async function updateTransaction(transaction: Transaction): Promise<Transaction> {
  const db = await getDB();
  const month = getMonthFromDate(transaction.date);

  const updatedTransaction: Transaction = {
    ...transaction,
    paymentMethod: transaction.paymentMethod ?? 'upi',
    note: transaction.note.trim(),
    month,
  };

  await db.put('transactions', updatedTransaction);
  return updatedTransaction;
}

export async function restoreTransaction(transaction: Transaction): Promise<Transaction> {
  const db = await getDB();
  const normalized: Transaction = {
    ...transaction,
    month: getMonthFromDate(transaction.date),
  };
  await db.put('transactions', normalized);
  return normalized;
}

export async function deleteTransaction(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('transactions', id);
}

export async function getTransaction(id: string): Promise<Transaction | undefined> {
  const db = await getDB();
  return db.get('transactions', id);
}

export async function getAllTransactions(): Promise<Transaction[]> {
  const db = await getDB();
  return db.getAll('transactions');
}

export async function getTransactionsByMonth(month: string): Promise<Transaction[]> {
  const db = await getDB();
  return db.getAllFromIndex('transactions', 'by-month', month);
}

export async function getTransactionsByDateRange(startDate: string, endDate: string): Promise<Transaction[]> {
  const db = await getDB();
  const allTransactions = await db.getAll('transactions');
  return allTransactions.filter((t) => t.date >= startDate && t.date <= endDate);
}

// Recurring operations
export async function getAllRecurringRules(): Promise<RecurringRule[]> {
  const db = await getDB();
  return db.getAll('recurring');
}

export async function addRecurringRule(
  rule: Omit<RecurringRule, 'id' | 'createdAt'>
): Promise<RecurringRule> {
  const db = await getDB();
  const newRule: RecurringRule = {
    ...rule,
    note: rule.note.trim(),
    id: createId(),
    createdAt: new Date().toISOString(),
  };
  await db.put('recurring', newRule);
  return newRule;
}

export async function updateRecurringRule(rule: RecurringRule): Promise<RecurringRule> {
  const db = await getDB();
  const updated: RecurringRule = {
    ...rule,
    note: rule.note.trim(),
  };
  await db.put('recurring', updated);
  return updated;
}

export async function deleteRecurringRule(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('recurring', id);
}

// Settings operations
export async function getSetting<T>(key: string): Promise<T | undefined> {
  const db = await getDB();
  const result = await db.get('settings', key);
  return result?.value as T | undefined;
}

export async function setSetting<T>(key: string, value: T): Promise<void> {
  const db = await getDB();
  await db.put('settings', { key, value });
}

export async function getUserPreferences(): Promise<UserPreferences> {
  const stored = await getSetting<Partial<UserPreferences>>('preferences');
  return { ...DEFAULT_PREFERENCES, ...stored };
}

export async function saveUserPreferences(prefs: UserPreferences): Promise<void> {
  await setSetting('preferences', prefs);
}

export async function getBudgetSettings(): Promise<BudgetSettings> {
  const stored = await getSetting<Partial<BudgetSettings>>('budget_settings');
  return {
    monthlyLimit: stored?.monthlyLimit ?? 0,
    categoryLimits: stored?.categoryLimits ?? {},
  };
}

export async function saveBudgetSettings(budgets: BudgetSettings): Promise<void> {
  await setSetting('budget_settings', budgets);
}

export async function getCustomCategories(): Promise<CustomCategoryDef[]> {
  const stored = await getSetting<CustomCategoryDef[]>('custom_categories');
  return Array.isArray(stored) ? stored : [];
}

export async function saveCustomCategories(cats: CustomCategoryDef[]): Promise<void> {
  await setSetting('custom_categories', cats);
}

export async function getEducationLoanPlan(): Promise<Partial<EducationLoanInput> | undefined> {
  return getSetting<Partial<EducationLoanInput>>('education_loan_plan');
}

export async function saveEducationLoanPlan(plan: EducationLoanInput): Promise<void> {
  await setSetting('education_loan_plan', plan);
}

export async function getFxRatesCache(): Promise<FxRatesSnapshot | undefined> {
  return getSetting<FxRatesSnapshot>('fx_rates_cache');
}

export async function saveFxRatesCache(snapshot: FxRatesSnapshot): Promise<void> {
  await setSetting('fx_rates_cache', snapshot);
}

// Export / Import
export async function exportData(): Promise<string> {
  const db = await getDB();
  const [transactions, settings, recurring] = await Promise.all([
    db.getAll('transactions'),
    db.getAll('settings'),
    db.getAll('recurring'),
  ]);

  return JSON.stringify(
    {
      app: 'pocket-ledger',
      version: DB_VERSION,
      exportDate: new Date().toISOString(),
      transactions,
      settings,
      recurring,
    },
    null,
    2
  );
}

function escapeCSVField(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportTransactionsCSV(
  transactions: Transaction[],
  categoryNameLookup: (id: string) => string
): string {
  const headers = ['Date', 'Type', 'Category', 'Payment Method', 'Amount', 'Note'];
  const rows = [...transactions]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((tx) =>
      [
        tx.date,
        tx.type,
        categoryNameLookup(tx.category),
        tx.paymentMethod ?? 'upi',
        tx.amount,
        tx.note,
      ]
        .map(escapeCSVField)
        .join(',')
    );
  return [headers.join(','), ...rows].join('\n');
}

function isValidTransactionCandidate(raw: unknown): raw is Partial<Transaction> & {
  type: 'income' | 'expense';
  amount: number;
  category: string;
  date: string;
} {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  if (obj.type !== 'income' && obj.type !== 'expense') return false;
  if (typeof obj.amount !== 'number' || !Number.isFinite(obj.amount) || obj.amount <= 0) return false;
  if (typeof obj.category !== 'string' || !obj.category.trim()) return false;
  if (typeof obj.date !== 'string' || !/^\d{4}-\d{2}-\d{2}/.test(obj.date)) return false;
  return true;
}

function isValidRecurringCandidate(raw: unknown): raw is RecurringRule {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  if (obj.type !== 'income' && obj.type !== 'expense') return false;
  if (typeof obj.amount !== 'number' || !Number.isFinite(obj.amount) || obj.amount <= 0) return false;
  if (typeof obj.category !== 'string' || !obj.category.trim()) return false;
  if (obj.frequency !== 'weekly' && obj.frequency !== 'monthly' && obj.frequency !== 'yearly') return false;
  if (typeof obj.nextDueDate !== 'string' || !/^\d{4}-\d{2}-\d{2}/.test(obj.nextDueDate)) return false;
  return true;
}

export async function importData(
  jsonData: string,
  mode: 'merge' | 'replace' = 'merge'
): Promise<{ success: boolean; imported: number; skipped: number; error?: string }> {
  try {
    const data = JSON.parse(jsonData);
    if (!data || typeof data !== 'object') {
      return { success: false, imported: 0, skipped: 0, error: 'Invalid JSON structure' };
    }

    const db = await getDB();

    if (mode === 'replace') {
      await Promise.all([
        db.clear('transactions'),
        db.clear('settings'),
        db.clear('recurring'),
      ]);
    }

    let imported = 0;
    let skipped = 0;

    if (Array.isArray(data.transactions)) {
      const tx = db.transaction('transactions', 'readwrite');
      for (const candidate of data.transactions) {
        if (!isValidTransactionCandidate(candidate)) {
          skipped++;
          continue;
        }
        const dateOnly = candidate.date.slice(0, 10);
        const normalized: Transaction = {
          id: typeof candidate.id === 'string' && candidate.id.trim() ? candidate.id : createId(),
          type: candidate.type,
          amount: candidate.amount,
          category: candidate.category.trim(),
          paymentMethod: (candidate.paymentMethod as PaymentMethodId) ?? 'upi',
          note: typeof candidate.note === 'string' ? candidate.note.trim() : '',
          date: dateOnly,
          month: getMonthFromDate(dateOnly),
          recurringId: typeof candidate.recurringId === 'string' ? candidate.recurringId : undefined,
          createdAt:
            typeof candidate.createdAt === 'string' && candidate.createdAt
              ? candidate.createdAt
              : new Date().toISOString(),
        };
        await tx.store.put(normalized);
        imported++;
      }
      await tx.done;
    }

    if (Array.isArray(data.settings)) {
      const tx = db.transaction('settings', 'readwrite');
      for (const setting of data.settings) {
        if (setting && typeof setting.key === 'string') {
          await tx.store.put({ key: setting.key, value: setting.value });
        }
      }
      await tx.done;
    }

    if (Array.isArray(data.recurring)) {
      const tx = db.transaction('recurring', 'readwrite');
      for (const rule of data.recurring) {
        if (isValidRecurringCandidate(rule)) {
          await tx.store.put({
            ...rule,
            id: typeof rule.id === 'string' && rule.id.trim() ? rule.id : createId(),
            paymentMethod: rule.paymentMethod ?? 'upi',
            note: typeof rule.note === 'string' ? rule.note : '',
            active: rule.active !== false,
            createdAt: rule.createdAt || new Date().toISOString(),
          });
        }
      }
      await tx.done;
    }

    if (imported === 0 && skipped > 0) {
      return { success: false, imported: 0, skipped, error: 'No valid transactions found in backup' };
    }

    return { success: true, imported, skipped };
  } catch (error) {
    console.error('Import failed:', error);
    return { success: false, imported: 0, skipped: 0, error: 'Could not parse JSON backup' };
  }
}

export async function clearAllData(): Promise<void> {
  const db = await getDB();
  await Promise.all([
    db.clear('transactions'),
    db.clear('settings'),
    db.clear('recurring'),
  ]);
}
