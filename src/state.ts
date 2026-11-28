import type { ProfitBasis } from './calc';
import { PLATFORMS } from './platforms';
import type { PlatformId } from './platforms/types';

export interface FeeState {
  value: number;
  cap: number | null;
}

export interface State {
  platform: PlatformId;
  mode: 'harga' | 'balik';
  hpp: number;
  profitPct: number;
  basis: ProfitBasis;
  diskonPct: number;
  hargaJual: number;
  fees: Record<PlatformId, Record<string, FeeState>>;
}

const KEY = 'kalkulator-seller:v1';

export function defaultFees(id: PlatformId): Record<string, FeeState> {
  const p = PLATFORMS.find((x) => x.id === id)!;
  return Object.fromEntries(p.fees.map((f) => [f.id, { value: f.value, cap: f.cap ?? null }]));
}

export function defaultState(): State {
  return {
    platform: 'shopee',
    mode: 'harga',
    hpp: 50000,
    profitPct: 15,
    basis: 'jual',
    diskonPct: 0,
    hargaJual: 75000,
    fees: {
      shopee: defaultFees('shopee'),
      lazada: defaultFees('lazada'),
      tiktok: defaultFees('tiktok'),
    },
  };
}

const num = (v: unknown, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : fallback;

/**
 * Baca state tersimpan. Data dari localStorage tidak dipercaya begitu saja:
 * hanya kunci yang dikenal & angka valid yang diambil.
 */
export function loadState(): State {
  const s = defaultState();
  let raw: unknown;
  try {
    const txt = localStorage.getItem(KEY);
    if (!txt) return s;
    raw = JSON.parse(txt);
  } catch {
    return s;
  }
  if (!raw || typeof raw !== 'object') return s;
  const r = raw as Record<string, unknown>;

  if (PLATFORMS.some((p) => p.id === r.platform)) s.platform = r.platform as PlatformId;
  if (r.mode === 'harga' || r.mode === 'balik') s.mode = r.mode;
  if (r.basis === 'jual' || r.basis === 'hpp') s.basis = r.basis;
  s.hpp = num(r.hpp, s.hpp);
  s.profitPct = num(r.profitPct, s.profitPct);
  s.diskonPct = num(r.diskonPct, s.diskonPct);
  s.hargaJual = num(r.hargaJual, s.hargaJual);

  const fees = r.fees && typeof r.fees === 'object' ? (r.fees as Record<string, unknown>) : {};
  for (const p of PLATFORMS) {
    const saved = fees[p.id] && typeof fees[p.id] === 'object' ? (fees[p.id] as Record<string, unknown>) : {};
    for (const f of p.fees) {
      const item = saved[f.id] as Record<string, unknown> | undefined;
      if (!item || typeof item !== 'object') continue;
      const target = s.fees[p.id][f.id]!;
      target.value = num(item.value, target.value);
      if (f.cap !== undefined) target.cap = num(item.cap, target.cap ?? 0);
    }
  }
  return s;
}

export function saveState(s: State): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* mode privat / storage penuh — abaikan */
  }
}
