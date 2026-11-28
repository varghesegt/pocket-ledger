import { CURRENCIES, CurrencyCode, DEFAULT_INR_RATES, getDefaultExchangeRate } from '@/lib/format';

export interface FxRatesSnapshot {
  ratesToInr: Record<CurrencyCode, number>;
  updatedAt: string;
  source: 'live' | 'cached' | 'default';
}

export const FX_STALE_MS = 6 * 60 * 60 * 1000; // Refresh automatically every 6 hours

export function createDefaultFxSnapshot(): FxRatesSnapshot {
  return {
    ratesToInr: { ...DEFAULT_INR_RATES },
    updatedAt: new Date().toISOString(),
    source: 'default',
  };
}

export function isFxSnapshotStale(snapshot: FxRatesSnapshot | undefined, nowMs = Date.now()): boolean {
  if (!snapshot || snapshot.source === 'default') return true;
  const ts = Date.parse(snapshot.updatedAt);
  if (!Number.isFinite(ts)) return true;
  return nowMs - ts >= FX_STALE_MS;
}

export function convertBetweenCurrencies(
  amount: number,
  from: CurrencyCode,
  to: CurrencyCode,
  ratesToInr: Record<CurrencyCode, number> = DEFAULT_INR_RATES
): number {
  if (!Number.isFinite(amount)) return 0;
  if (from === to) return amount;
  const rate = getDefaultExchangeRate(from, to, ratesToInr);
  return amount * rate;
}

function normalizeInrBaseRates(rawPerInr: Record<string, number>): Record<CurrencyCode, number> {
  const result: Record<CurrencyCode, number> = { ...DEFAULT_INR_RATES };
  (Object.keys(CURRENCIES) as CurrencyCode[]).forEach((code) => {
    if (code === 'INR') {
      result.INR = 1;
      return;
    }
    const perInr = rawPerInr[code] ?? rawPerInr[code.toLowerCase()];
    if (typeof perInr === 'number' && Number.isFinite(perInr) && perInr > 0) {
      // API gives 1 INR = X Foreign; invert to get 1 Foreign = Y INR
      result[code] = Number((1 / perInr).toFixed(4));
    }
  });
  return result;
}

/**
 * Fetches live exchange rates anchored to INR from public zero-key FX endpoints.
 * Falls back cleanly if offline.
 */
export async function fetchLiveFxRates(): Promise<FxRatesSnapshot> {
  const providers: Array<() => Promise<Record<string, number> | null>> = [
    async () => {
      const res = await fetch('https://open.er-api.com/v6/latest/INR');
      if (!res.ok) return null;
      const json = (await res.json()) as { result?: string; rates?: Record<string, number> };
      return json?.rates ?? null;
    },
    async () => {
      const res = await fetch(
        'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/inr.json'
      );
      if (!res.ok) return null;
      const json = (await res.json()) as { inr?: Record<string, number> };
      return json?.inr ?? null;
    },
  ];

  for (const loadProvider of providers) {
    try {
      const rawRates = await loadProvider();
      if (rawRates && typeof rawRates === 'object') {
        return {
          ratesToInr: normalizeInrBaseRates(rawRates),
          updatedAt: new Date().toISOString(),
          source: 'live',
        };
      }
    } catch {
      // Try next provider or fall back to cached/default
    }
  }

  throw new Error('Unable to reach live FX rate providers');
}
