import { describe, it, expect, vi } from 'vitest';
import {
  CURRENCIES,
  DEFAULT_INR_RATES,
  PRIMARY_SALARY_CURRENCIES,
  formatCurrency,
  getDefaultExchangeRate,
  getMonthFromDate,
  parseMonthKey,
} from '@/lib/format';
import {
  convertBetweenCurrencies,
  fetchLiveFxRates,
  isFxSnapshotStale,
} from '@/lib/fx';
import {
  advanceNextDueDate,
  analyzeExpenseReduction,
  computeDueRecurring,
  computeMonthlyStats,
  computeOverallStats,
  generateInsights,
} from '@/lib/finance';
import { categories, resolveCategories } from '@/lib/categories';
import { exportTransactionsCSV, RecurringRule, Transaction } from '@/lib/db';

const makeTx = (overrides: Partial<Transaction> = {}): Transaction => ({
  id: 'tx-1',
  type: 'expense',
  amount: 500,
  category: 'food',
  paymentMethod: 'upi',
  note: 'Lunch',
  date: '2026-11-10',
  month: '2026-11',
  createdAt: '2026-11-10T10:00:00.000Z',
  ...overrides,
});

describe('format utilities', () => {
  it('extracts YYYY-MM directly without timezone shifts', () => {
    expect(getMonthFromDate('2026-03-01')).toBe('2026-03');
    expect(getMonthFromDate('2026-01-01T00:00:00Z')).toBe('2026-01');
  });

  it('parses month keys safely to day 1', () => {
    const parsed = parseMonthKey('2026-02');
    expect(parsed.getFullYear()).toBe(2026);
    expect(parsed.getMonth()).toBe(1);
    expect(parsed.getDate()).toBe(1);
  });

  it('formats currency, compact ticks, and privacy masks', () => {
    expect(formatCurrency(1500, 'INR')).toBe('₹1,500');
    expect(formatCurrency(1500, 'INR', { compact: true })).toBe('₹1.5k');
    expect(formatCurrency(150000, 'INR', { compact: true })).toBe('₹1.5L');
    expect(formatCurrency(250, 'INR', { compact: true })).toBe('₹250');
    expect(formatCurrency(1234, 'INR', { hide: true })).toBe('₹••••');
    expect(formatCurrency(99.5, 'USD')).toBe('$99.50');
  });
});

describe('finance calculations & insights', () => {
  it('computes monthly stats, breakdowns, and MoM deltas accurately', () => {
    const current: Transaction[] = [
      makeTx({ id: '1', type: 'income', amount: 10000, category: 'salary', paymentMethod: 'bank' }),
      makeTx({ id: '2', type: 'expense', amount: 2500, category: 'food', paymentMethod: 'upi' }),
      makeTx({ id: '3', type: 'expense', amount: 1500, category: 'transport', paymentMethod: 'card' }),
    ];
    const previous: Transaction[] = [
      makeTx({ id: '0', type: 'expense', amount: 5000, category: 'food', month: '2026-10', date: '2026-10-15' }),
    ];

    const stats = computeMonthlyStats(current, previous, '2026-11', new Date('2026-11-20T12:00:00'));

    expect(stats.totalIncome).toBe(10000);
    expect(stats.totalExpense).toBe(4000);
    expect(stats.balance).toBe(6000);
    expect(stats.savingsPercentage).toBe(60);
    expect(stats.highestExpenseCategory).toBe('food');
    expect(stats.lowestExpenseCategory).toBe('transport');
    expect(stats.paymentMethodBreakdown.upi.total).toBe(2500);
    expect(stats.paymentMethodBreakdown.card.total).toBe(1500);
    expect(stats.expenseDeltaPct).toBeCloseTo(-20);
    expect(stats.dailyAverageExpense).toBeCloseTo(200);
    expect(stats.projectedMonthSpend).toBeCloseTo(6000);
  });

  it('generates non-duplicated insights using category display names', () => {
    const current: Transaction[] = [
      makeTx({ id: '1', type: 'income', amount: 10000, category: 'salary' }),
      makeTx({ id: '2', type: 'expense', amount: 4500, category: 'food' }),
    ];
    const stats = computeMonthlyStats(current, [], '2026-11', new Date('2026-11-15T12:00:00'));
    const insights = generateInsights(
      stats,
      { monthlyLimit: 5000, categoryLimits: { food: 4000 } },
      categories,
      'INR'
    );

    const joined = insights.map((i) => i.message).join('\n');
    expect(joined).toContain('Food & Dining');
    expect(joined).not.toContain('spent most on food');
    expect(insights.some((i) => i.id === 'budget-pace')).toBe(true);
    expect(insights.some((i) => i.id === 'cat-budget-food')).toBe(true);
  });

  it('advances recurring dates safely and finds due rules', () => {
    expect(advanceNextDueDate('2026-01-31', 'monthly')).toBe('2026-02-28');
    expect(advanceNextDueDate('2026-11-20', 'weekly')).toBe('2026-11-27');
    expect(advanceNextDueDate('2026-11-20', 'yearly')).toBe('2027-11-20');

    const rules: RecurringRule[] = [
      {
        id: 'r1',
        type: 'expense',
        amount: 999,
        category: 'utilities',
        paymentMethod: 'upi',
        note: 'Fiber',
        frequency: 'monthly',
        nextDueDate: '2026-11-25',
        active: true,
        createdAt: '2026-10-25T00:00:00Z',
      },
      {
        id: 'r2',
        type: 'expense',
        amount: 500,
        category: 'gaming',
        paymentMethod: 'card',
        note: 'Paused sub',
        frequency: 'monthly',
        nextDueDate: '2026-11-01',
        active: false,
        createdAt: '2026-10-01T00:00:00Z',
      },
      {
        id: 'r3',
        type: 'income',
        amount: 50000,
        category: 'salary',
        paymentMethod: 'bank',
        note: 'Salary',
        frequency: 'monthly',
        nextDueDate: '2026-12-01',
        active: true,
        createdAt: '2026-11-01T00:00:00Z',
      },
    ];

    const due = computeDueRecurring(rules, '2026-11-28');
    expect(due.map((r) => r.id)).toEqual(['r1']);
  });

  it('computes all-time overall totals and expense reduction opportunities', () => {
    const txs: Transaction[] = [
      makeTx({ id: '1', type: 'income', amount: 50000, category: 'salary', month: '2026-11', date: '2026-11-01' }),
      makeTx({ id: '2', type: 'expense', amount: 12000, category: 'rent', month: '2026-11', date: '2026-11-02' }),
      makeTx({ id: '3', type: 'expense', amount: 8000, category: 'shopping', month: '2026-11', date: '2026-11-05' }),
      makeTx({ id: '4', type: 'expense', amount: 4000, category: 'food', month: '2026-11', date: '2026-11-06' }),
      makeTx({ id: '5', type: 'income', amount: 50000, category: 'salary', month: '2026-10', date: '2026-10-01' }),
      makeTx({ id: '6', type: 'expense', amount: 3000, category: 'shopping', month: '2026-10', date: '2026-10-05' }),
    ];

    const overall = computeOverallStats(txs);
    expect(overall.totalIncome).toBe(100000);
    expect(overall.totalExpense).toBe(27000);
    expect(overall.netBalance).toBe(73000);
    expect(overall.activeMonthsCount).toBe(2);

    const currentMonth = txs.filter((t) => t.month === '2026-11');
    const prevMonth = txs.filter((t) => t.month === '2026-10');
    const reduction = analyzeExpenseReduction(
      currentMonth,
      prevMonth,
      { monthlyLimit: 0, categoryLimits: {} },
      categories,
      20
    );

    expect(reduction.essentialTotal).toBe(12000);
    expect(reduction.discretionaryTotal).toBe(8000);
    expect(reduction.flexibleTotal).toBe(4000);
    expect(reduction.opportunities[0].categoryId).toBe('shopping');
    expect(reduction.opportunities[0].reason).toBe('spike');
    expect(reduction.potentialMonthlySavings).toBeGreaterThan(0);
    expect(reduction.potentialAnnualSavings).toBeCloseTo(reduction.potentialMonthlySavings * 12, 2);
  });
});

describe('multi-currency & live FX rates to INR', () => {
  it('supports SGD, EUR, USD, GBP, AED, and INR salary currencies', () => {
    expect(PRIMARY_SALARY_CURRENCIES).toEqual(['INR', 'SGD', 'USD', 'EUR', 'GBP', 'AED']);
    expect(CURRENCIES.SGD.symbol).toBe('S$');
    expect(convertBetweenCurrencies(1000, 'SGD', 'INR', DEFAULT_INR_RATES)).toBeCloseTo(63000, 1);
    expect(getDefaultExchangeRate('AED', 'INR', DEFAULT_INR_RATES)).toBeCloseTo(DEFAULT_INR_RATES.AED, 2);
  });

  it('normalizes live INR-based FX API responses and detects stale snapshots', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        result: 'success',
        rates: {
          INR: 1,
          SGD: 1 / 64,
          USD: 1 / 85,
          EUR: 1 / 92,
          GBP: 1 / 108,
          AED: 1 / 23.15,
        },
      }),
    } as Response);

    const live = await fetchLiveFxRates();
    expect(live.source).toBe('live');
    expect(live.ratesToInr.SGD).toBeCloseTo(64, 2);
    expect(live.ratesToInr.USD).toBeCloseTo(85, 2);
    expect(live.ratesToInr.EUR).toBeCloseTo(92, 2);
    expect(live.ratesToInr.GBP).toBeCloseTo(108, 2);
    expect(live.ratesToInr.AED).toBeCloseTo(23.15, 2);
    expect(isFxSnapshotStale(live)).toBe(false);

    fetchSpy.mockRestore();
  });
});

describe('categories and CSV export', () => {
  it('merges custom categories before Other', () => {
    const merged = resolveCategories([
      {
        id: 'custom-pets',
        name: 'Pets',
        iconName: 'PawPrint',
        color: '#10b981',
        type: 'expense',
      },
    ]);
    const petsIdx = merged.findIndex((c) => c.id === 'custom-pets');
    const otherIdx = merged.findIndex((c) => c.id === 'other');
    expect(petsIdx).toBeGreaterThan(-1);
    expect(petsIdx).toBeLessThan(otherIdx);
  });

  it('escapes commas and quotes cleanly in CSV export', () => {
    const csv = exportTransactionsCSV(
      [makeTx({ note: 'Coffee, "special" roast' })],
      () => 'Food & Dining'
    );
    const lines = csv.split('\n');
    expect(lines[0]).toBe('Date,Type,Category,Payment Method,Amount,Note');
    expect(lines[1]).toContain('"Coffee, ""special"" roast"');
  });
});
