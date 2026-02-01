import { openDB, DBSchema, IDBPDatabase } from 'idb';

export interface Transaction {
  id: string;
  type: 'income' | 'expense';
  amount: number;
  category: string;
  note: string;
  date: string;
  month: string;
  createdAt: string;
}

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
}

const DB_NAME = 'myfinance-vault';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<FinanceDB>> | null = null;

export async function getDB(): Promise<IDBPDatabase<FinanceDB>> {
  if (!dbPromise) {
    dbPromise = openDB<FinanceDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        // Transactions store
        if (!db.objectStoreNames.contains('transactions')) {
          const txStore = db.createObjectStore('transactions', { keyPath: 'id' });
          txStore.createIndex('by-month', 'month');
          txStore.createIndex('by-date', 'date');
          txStore.createIndex('by-type', 'type');
          txStore.createIndex('by-category', 'category');
        }

        // Settings store
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'key' });
        }
      },
    });
  }
  return dbPromise;
}

// Transaction operations
export async function addTransaction(transaction: Omit<Transaction, 'id' | 'month' | 'createdAt'>): Promise<Transaction> {
  const db = await getDB();
  const id = crypto.randomUUID();
  const date = new Date(transaction.date);
  const month = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  
  const newTransaction: Transaction = {
    ...transaction,
    id,
    month,
    createdAt: new Date().toISOString(),
  };

  await db.put('transactions', newTransaction);
  return newTransaction;
}

export async function updateTransaction(transaction: Transaction): Promise<Transaction> {
  const db = await getDB();
  const date = new Date(transaction.date);
  const month = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  
  const updatedTransaction: Transaction = {
    ...transaction,
    month,
  };

  await db.put('transactions', updatedTransaction);
  return updatedTransaction;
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
  return allTransactions.filter(t => t.date >= startDate && t.date <= endDate);
}

// Export/Import
export async function exportData(): Promise<string> {
  const db = await getDB();
  const transactions = await db.getAll('transactions');
  const settings = await db.getAll('settings');
  
  return JSON.stringify({
    version: DB_VERSION,
    exportDate: new Date().toISOString(),
    transactions,
    settings,
  }, null, 2);
}

export async function importData(jsonData: string): Promise<{ success: boolean; imported: number }> {
  try {
    const data = JSON.parse(jsonData);
    const db = await getDB();

    let imported = 0;
    
    if (data.transactions && Array.isArray(data.transactions)) {
      const tx = db.transaction('transactions', 'readwrite');
      for (const transaction of data.transactions) {
        await tx.store.put(transaction);
        imported++;
      }
      await tx.done;
    }

    if (data.settings && Array.isArray(data.settings)) {
      const tx = db.transaction('settings', 'readwrite');
      for (const setting of data.settings) {
        await tx.store.put(setting);
      }
      await tx.done;
    }

    return { success: true, imported };
  } catch (error) {
    console.error('Import failed:', error);
    return { success: false, imported: 0 };
  }
}

export async function clearAllData(): Promise<void> {
  const db = await getDB();
  await db.clear('transactions');
  await db.clear('settings');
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
