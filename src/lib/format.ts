import { format, parse, isValid } from 'date-fns';

export type CurrencyCode = 'INR' | 'SGD' | 'USD' | 'EUR' | 'GBP' | 'AED' | 'CAD' | 'AUD' | 'JPY';

export interface CurrencyConfig {
  code: CurrencyCode;
  symbol: string;
  locale: string;
  name: string;
  decimals: number;
}

export const CURRENCIES: Record<CurrencyCode, CurrencyConfig> = {
  INR: { code: 'INR', symbol: '₹', locale: 'en-IN', name: 'Indian Rupee (₹)', decimals: 0 },
  SGD: { code: 'SGD', symbol: 'S$', locale: 'en-SG', name: 'Singapore Dollar (S$)', decimals: 2 },
  USD: { code: 'USD', symbol: '$', locale: 'en-US', name: 'US Dollar ($)', decimals: 2 },
  EUR: { code: 'EUR', symbol: '€', locale: 'en-IE', name: 'Euro (€)', decimals: 2 },
  GBP: { code: 'GBP', symbol: '£', locale: 'en-GB', name: 'British Pound (£)', decimals: 2 },
  AED: { code: 'AED', symbol: 'د.إ', locale: 'en-AE', name: 'UAE Dirham (AED)', decimals: 2 },
  CAD: { code: 'CAD', symbol: 'C$', locale: 'en-CA', name: 'Canadian Dollar (C$)', decimals: 2 },
  AUD: { code: 'AUD', symbol: 'A$', locale: 'en-AU', name: 'Australian Dollar (A$)', decimals: 2 },
  JPY: { code: 'JPY', symbol: '¥', locale: 'ja-JP', name: 'Japanese Yen (¥)', decimals: 0 },
};

export const PRIMARY_SALARY_CURRENCIES: CurrencyCode[] = ['INR', 'SGD', 'USD', 'EUR', 'GBP', 'AED'];

/**
 * Baseline value of 1 unit of each currency in INR (used offline or before live refresh).
 */
export const DEFAULT_INR_RATES: Record<CurrencyCode, number> = {
  INR: 1,
  SGD: 63.0,
  USD: 84.5,
  EUR: 91.5,
  GBP: 107.0,
  AED: 23.01,
  CAD: 60.5,
  AUD: 55.2,
  JPY: 0.556,
};

export function getDefaultExchangeRate(
  from: CurrencyCode,
  to: CurrencyCode,
  ratesToInr: Record<CurrencyCode, number> = DEFAULT_INR_RATES
): number {
  if (from === to) return 1;
  const fromInr = ratesToInr[from] ?? DEFAULT_INR_RATES[from] ?? 1;
  const toInr = ratesToInr[to] ?? DEFAULT_INR_RATES[to] ?? 1;
  if (toInr <= 0) return 1;
  return Number((fromInr / toInr).toFixed(4));
}

export function getCurrencySymbol(currency: CurrencyCode = 'INR'): string {
  return CURRENCIES[currency]?.symbol ?? '₹';
}

export function formatCurrency(
  amount: number,
  currency: CurrencyCode = 'INR',
  options?: { compact?: boolean; hide?: boolean; showSign?: boolean }
): string {
  if (options?.hide) {
    const symbol = getCurrencySymbol(currency);
    return `${symbol}••••`;
  }

  const config = CURRENCIES[currency] ?? CURRENCIES.INR;
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const absAmount = Math.abs(safeAmount);
  const sign = safeAmount < 0 ? '-' : options?.showSign && safeAmount > 0 ? '+' : '';

  if (options?.compact) {
    if (currency === 'INR') {
      if (absAmount >= 10000000) return `${sign}${config.symbol}${(absAmount / 10000000).toFixed(1)}Cr`;
      if (absAmount >= 100000) return `${sign}${config.symbol}${(absAmount / 100000).toFixed(1)}L`;
      if (absAmount >= 1000) return `${sign}${config.symbol}${(absAmount / 1000).toFixed(absAmount >= 10000 ? 0 : 1)}k`;
      return `${sign}${config.symbol}${Math.round(absAmount)}`;
    }
    if (absAmount >= 1000000) return `${sign}${config.symbol}${(absAmount / 1000000).toFixed(1)}M`;
    if (absAmount >= 1000) return `${sign}${config.symbol}${(absAmount / 1000).toFixed(absAmount >= 10000 ? 0 : 1)}k`;
    return `${sign}${config.symbol}${Math.round(absAmount)}`;
  }

  const hasFraction = Math.abs(absAmount % 1) > 0.001;
  const maxDigits = config.decimals === 0 ? (hasFraction ? 2 : 0) : 2;
  const minDigits = config.decimals === 0 ? 0 : hasFraction ? 2 : 0;

  const formatted = new Intl.NumberFormat(config.locale, {
    style: 'currency',
    currency: config.code,
    minimumFractionDigits: minDigits,
    maximumFractionDigits: maxDigits,
  }).format(absAmount);

  return `${sign}${formatted}`;
}

/**
 * Extracts YYYY-MM safely from a YYYY-MM-DD date string without timezone shifts.
 */
export function getMonthFromDate(dateStr: string): string {
  if (/^\d{4}-\d{2}-\d{2}/.test(dateStr)) {
    return dateStr.slice(0, 7);
  }
  const parsed = new Date(dateStr);
  if (isValid(parsed)) {
    return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}`;
  }
  return getCurrentMonthKey();
}

export function getTodayDateKey(now: Date = new Date()): string {
  return format(now, 'yyyy-MM-dd');
}

export function getCurrentMonthKey(now: Date = new Date()): string {
  return format(now, 'yyyy-MM');
}

export function parseMonthKey(monthKey: string): Date {
  const normalized = /^\d{4}-\d{2}$/.test(monthKey) ? `${monthKey}-01` : `${getCurrentMonthKey()}-01`;
  const parsed = parse(normalized, 'yyyy-MM-dd', new Date());
  return isValid(parsed) ? parsed : new Date();
}

export function parseDateKey(dateStr: string): Date {
  const parsed = parse(dateStr.slice(0, 10), 'yyyy-MM-dd', new Date());
  return isValid(parsed) ? parsed : new Date();
}
