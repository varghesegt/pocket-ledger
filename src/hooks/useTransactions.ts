import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Transaction,
  getAllTransactions,
  getTransactionsByMonth,
  addTransaction as dbAddTransaction,
  updateTransaction as dbUpdateTransaction,
  deleteTransaction as dbDeleteTransaction,
} from '@/lib/db';

export interface MonthlyStats {
  totalIncome: number;
  totalExpense: number;
  balance: number;
  savingsPercentage: number;
  transactionCount: number;
  categoryBreakdown: Record<string, { total: number; count: number }>;
  highestExpenseCategory: string | null;
  lowestExpenseCategory: string | null;
}

export function useTransactions(selectedMonth?: string) {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [allTransactions, setAllTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const currentMonth = useMemo(() => {
    if (selectedMonth) return selectedMonth;
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }, [selectedMonth]);

  const loadTransactions = useCallback(async () => {
    try {
      setLoading(true);
      const [monthlyData, allData] = await Promise.all([
        getTransactionsByMonth(currentMonth),
        getAllTransactions(),
      ]);
      setTransactions(monthlyData.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()));
      setAllTransactions(allData.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()));
      setError(null);
    } catch (err) {
      setError('Failed to load transactions');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [currentMonth]);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  const addTransaction = useCallback(async (data: Omit<Transaction, 'id' | 'month' | 'createdAt'>) => {
    try {
      const newTransaction = await dbAddTransaction(data);
      await loadTransactions();
      return newTransaction;
    } catch (err) {
      setError('Failed to add transaction');
      throw err;
    }
  }, [loadTransactions]);

  const updateTransaction = useCallback(async (transaction: Transaction) => {
    try {
      const updated = await dbUpdateTransaction(transaction);
      await loadTransactions();
      return updated;
    } catch (err) {
      setError('Failed to update transaction');
      throw err;
    }
  }, [loadTransactions]);

  const deleteTransaction = useCallback(async (id: string) => {
    try {
      await dbDeleteTransaction(id);
      await loadTransactions();
    } catch (err) {
      setError('Failed to delete transaction');
      throw err;
    }
  }, [loadTransactions]);

  const stats: MonthlyStats = useMemo(() => {
    const income = transactions.filter(t => t.type === 'income');
    const expenses = transactions.filter(t => t.type === 'expense');
    
    const totalIncome = income.reduce((sum, t) => sum + t.amount, 0);
    const totalExpense = expenses.reduce((sum, t) => sum + t.amount, 0);
    const balance = totalIncome - totalExpense;
    const savingsPercentage = totalIncome > 0 ? ((totalIncome - totalExpense) / totalIncome) * 100 : 0;

    // Category breakdown for expenses
    const categoryBreakdown: Record<string, { total: number; count: number }> = {};
    expenses.forEach(t => {
      if (!categoryBreakdown[t.category]) {
        categoryBreakdown[t.category] = { total: 0, count: 0 };
      }
      categoryBreakdown[t.category].total += t.amount;
      categoryBreakdown[t.category].count++;
    });

    // Find highest and lowest expense categories
    const sortedCategories = Object.entries(categoryBreakdown).sort((a, b) => b[1].total - a[1].total);
    const highestExpenseCategory = sortedCategories[0]?.[0] || null;
    const lowestExpenseCategory = sortedCategories.length > 1 ? sortedCategories[sortedCategories.length - 1][0] : null;

    return {
      totalIncome,
      totalExpense,
      balance,
      savingsPercentage,
      transactionCount: transactions.length,
      categoryBreakdown,
      highestExpenseCategory,
      lowestExpenseCategory,
    };
  }, [transactions]);

  const insights = useMemo(() => {
    const messages: string[] = [];
    
    if (stats.highestExpenseCategory) {
      messages.push(`You spent most on ${stats.highestExpenseCategory} this month`);
    }
    
    if (stats.savingsPercentage > 30) {
      messages.push(`Great job! You're saving ${stats.savingsPercentage.toFixed(0)}% of your income`);
    } else if (stats.savingsPercentage < 10 && stats.totalIncome > 0) {
      messages.push(`Your savings are low at ${stats.savingsPercentage.toFixed(0)}%. Consider reducing expenses`);
    }
    
    if (stats.balance < 0) {
      messages.push(`Warning: You're spending more than you earn this month`);
    }

    return messages;
  }, [stats]);

  const availableMonths = useMemo(() => {
    const months = new Set<string>();
    allTransactions.forEach(t => months.add(t.month));
    return Array.from(months).sort().reverse();
  }, [allTransactions]);

  return {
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
    refresh: loadTransactions,
  };
}
