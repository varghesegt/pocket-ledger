import React, { createContext, useContext, useState, ReactNode } from 'react';
import { Transaction } from '@/lib/db';
import { useTransactions, MonthlyStats } from '@/hooks/useTransactions';

interface AppContextType {
  transactions: Transaction[];
  allTransactions: Transaction[];
  loading: boolean;
  error: string | null;
  stats: MonthlyStats;
  insights: string[];
  currentMonth: string;
  selectedMonth: string;
  setSelectedMonth: (month: string) => void;
  availableMonths: string[];
  addTransaction: (data: Omit<Transaction, 'id' | 'month' | 'createdAt'>) => Promise<Transaction>;
  updateTransaction: (transaction: Transaction) => Promise<Transaction>;
  deleteTransaction: (id: string) => Promise<void>;
  refresh: () => Promise<void>;
  showAddModal: boolean;
  setShowAddModal: (show: boolean) => void;
  editingTransaction: Transaction | null;
  setEditingTransaction: (transaction: Transaction | null) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: ReactNode }) {
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);

  const {
    transactions,
    allTransactions,
    loading,
    error,
    stats,
    insights,
    currentMonth,
    availableMonths,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    refresh,
  } = useTransactions(selectedMonth);

  return (
    <AppContext.Provider
      value={{
        transactions,
        allTransactions,
        loading,
        error,
        stats,
        insights,
        currentMonth,
        selectedMonth,
        setSelectedMonth,
        availableMonths,
        addTransaction,
        updateTransaction,
        deleteTransaction,
        refresh,
        showAddModal,
        setShowAddModal,
        editingTransaction,
        setEditingTransaction,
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
