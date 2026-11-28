import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AppProvider, useApp } from '@/contexts/AppContext';
import { AddTransactionModal } from '@/components/transactions/AddTransactionModal';
import { TransactionList } from '@/components/transactions/TransactionList';
import { ThemeToggle } from '@/components/common/ThemeToggle';
import { ExpenseReductionPanel } from '@/components/dashboard/ExpenseReductionPanel';
import type { Transaction } from '@/lib/db';
import { getCurrentMonthKey, getTodayDateKey } from '@/lib/format';

const today = getTodayDateKey();
const currentMonth = getCurrentMonthKey();

const mockTransactions: Transaction[] = [
  {
    id: 'tx-1',
    type: 'expense',
    amount: 420,
    category: 'food',
    paymentMethod: 'upi',
    note: 'Dinner bowl',
    date: today,
    month: currentMonth,
    createdAt: `${today}T18:00:00.000Z`,
  },
];

const dbMocks = vi.hoisted(() => ({
  addTransaction: vi.fn(),
  updateTransaction: vi.fn(),
  deleteTransaction: vi.fn(),
  restoreTransaction: vi.fn(),
  addRecurringRule: vi.fn(),
  getAllTransactions: vi.fn(),
  getAllRecurringRules: vi.fn(),
  getUserPreferences: vi.fn(),
  getBudgetSettings: vi.fn(),
  getCustomCategories: vi.fn(),
}));

vi.mock('@/lib/db', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/db')>();
  return {
    ...actual,
    getAllTransactions: dbMocks.getAllTransactions,
    getAllRecurringRules: dbMocks.getAllRecurringRules,
    getUserPreferences: dbMocks.getUserPreferences,
    getBudgetSettings: dbMocks.getBudgetSettings,
    getCustomCategories: dbMocks.getCustomCategories,
    addTransaction: dbMocks.addTransaction,
    updateTransaction: dbMocks.updateTransaction,
    deleteTransaction: dbMocks.deleteTransaction,
    restoreTransaction: dbMocks.restoreTransaction,
    addRecurringRule: dbMocks.addRecurringRule,
  };
});

function OpenModalButton() {
  const { setShowAddModal } = useApp();
  return (
    <button type="button" onClick={() => setShowAddModal(true)}>
      Open Modal
    </button>
  );
}

describe('Pocket Ledger components', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    dbMocks.getAllTransactions.mockResolvedValue(mockTransactions);
    dbMocks.getAllRecurringRules.mockResolvedValue([]);
    dbMocks.getUserPreferences.mockResolvedValue({
      currency: 'INR',
      defaultPaymentMethod: 'upi',
      hideBalances: false,
    });
    dbMocks.getBudgetSettings.mockResolvedValue({
      monthlyLimit: 0,
      categoryLimits: {},
    });
    dbMocks.getCustomCategories.mockResolvedValue([]);
    dbMocks.addTransaction.mockImplementation(async (data) => ({
      ...data,
      id: 'tx-new',
      month: currentMonth,
      createdAt: new Date().toISOString(),
    }));
  });

  it('resets incompatible category when toggling expense to income in AddTransactionModal', async () => {
    render(
      <AppProvider>
        <OpenModalButton />
        <AddTransactionModal />
      </AppProvider>
    );

    await waitFor(() => expect(dbMocks.getAllTransactions).toHaveBeenCalled());
    fireEvent.click(screen.getByText('Open Modal'));

    fireEvent.change(screen.getByPlaceholderText('0'), { target: { value: '1500' } });
    fireEvent.click(screen.getByText('Food & Dining'));

    // Switch type to Income -> Food & Dining is expense-only, so category must reset
    fireEvent.click(screen.getByRole('button', { name: 'Income' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save Transaction' }));

    expect(await screen.findByText('Please select a category')).toBeInTheDocument();
    expect(dbMocks.addTransaction).not.toHaveBeenCalled();

    // Pick valid income category and submit
    fireEvent.click(screen.getByText('Salary'));
    fireEvent.click(screen.getByRole('button', { name: 'Save Transaction' }));

    await waitFor(() =>
      expect(dbMocks.addTransaction).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'income',
          amount: 1500,
          category: 'salary',
          paymentMethod: 'upi',
        })
      )
    );
  });

  it('renders grouped transactions and opens detail drawer on tap', async () => {
    render(
      <AppProvider>
        <TransactionList />
      </AppProvider>
    );

    expect(await screen.findByText('Today')).toBeInTheDocument();
    const row = screen.getByText('Food & Dining');
    fireEvent.click(row);

    expect(await screen.findByRole('button', { name: /Duplicate/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Edit/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Delete/i })).toBeInTheDocument();
  });

  it('applies full light theme on document root', async () => {
    render(
      <AppProvider>
        <ThemeToggle />
      </AppProvider>
    );

    await waitFor(() => expect(dbMocks.getAllTransactions).toHaveBeenCalled());

    expect(screen.getByText('Light')).toBeInTheDocument();
    expect(document.documentElement.classList.contains('light')).toBe(true);
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });

  it('renders expense reduction breakdown and responds to cut percentage switches', async () => {
    dbMocks.getAllTransactions.mockResolvedValue([
      ...mockTransactions,
      {
        id: 'tx-2',
        type: 'income',
        amount: 20000,
        category: 'salary',
        paymentMethod: 'bank',
        note: 'Paycheck',
        date: today,
        month: currentMonth,
        createdAt: `${today}T09:00:00.000Z`,
      },
      {
        id: 'tx-3',
        type: 'expense',
        amount: 5000,
        category: 'shopping',
        paymentMethod: 'card',
        note: 'Sneakers',
        date: today,
        month: currentMonth,
        createdAt: `${today}T12:00:00.000Z`,
      },
    ]);

    render(
      <AppProvider>
        <ExpenseReductionPanel />
      </AppProvider>
    );

    expect(await screen.findByText('Where to Reduce Expenses')).toBeInTheDocument();
    expect(screen.getByText('Shopping')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '-30%' }));
    expect(screen.getByText(/Cutting top reducible items by 30% saves/i)).toBeInTheDocument();
  });

  it('converts foreign-currency salary entries (SGD) into INR when saving', async () => {
    render(
      <AppProvider>
        <OpenModalButton />
        <AddTransactionModal />
      </AppProvider>
    );

    await waitFor(() => expect(dbMocks.getAllTransactions).toHaveBeenCalled());
    fireEvent.click(screen.getByText('Open Modal'));

    fireEvent.click(screen.getByRole('button', { name: 'Income' }));
    fireEvent.change(screen.getByLabelText('Entry currency'), { target: { value: 'SGD' } });
    fireEvent.change(screen.getByPlaceholderText('0'), { target: { value: '1000' } });
    fireEvent.click(screen.getByText('Salary'));
    fireEvent.click(screen.getByRole('button', { name: 'Save Transaction' }));

    await waitFor(() =>
      expect(dbMocks.addTransaction).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'income',
          amount: 63000,
          category: 'salary',
        })
      )
    );
  });
});
