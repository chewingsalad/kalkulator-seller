import type { FeeKind } from './platforms/types';

/** Nilai biaya yang sedang dipakai (sudah bisa diubah user). */
export interface Fee {
  id: string;
  label: string;
  kind: FeeKind;
  value: number;
  cap: number | null;
  /** Tandai biaya iklan (untuk ROAS). */
  ads?: boolean;
}

export type ProfitBasis = 'jual' | 'hpp';

interface Base {
  hpp: number;
  diskonPct: number;
  fees: Fee[];
}
export interface HargaInput extends Base {
  mode: 'harga';
  profitPct: number;
  basis: ProfitBasis;
}
export interface BalikInput extends Base {
  mode: 'balik';
  hargaJual: number;
}
export type CalcInput = HargaInput | BalikInput;

export interface Deduction {
  id: string;
  label: string;
  kind: FeeKind;
  pct: number | null;
  amount: number;
  capped: boolean;
}

export interface CalcOk {
  ok: true;
  hargaJual: number;
  hargaFinal: number;
  hpp: number;
  deductions: Deduction[];
  totalPotongan: number;
  /** Total potongan terhadap harga final (%). */
  totalPotonganPct: number;
  untung: number;
  /** Untung terhadap harga final (%). */
  marginPct: number;
  /** Untung terhadap HPP (%). */
  markupPct: number;
  /** ROI: untung ÷ total uang keluar (HPP + semua potongan), dalam %. */
  roiPct: number;
  /** Biaya iklan per item (Rp). */
  biayaIklan: number;
  /** Harga final ÷ biaya iklan. null kalau tidak pakai iklan. */
  roas: number | null;
  /** Untung sebelum dipotong iklan (Rp). */
  untungSebelumIklan: number;
  /** ROAS minimum supaya tidak rugi. null kalau tanpa iklan pun sudah rugi. */
  roasBep: number | null;
  /** Biaya iklan maksimum per item sebelum rugi (Rp, min 0). */
  maxIklan: number;
}
export interface CalcErr {
  ok: false;
  error: string;
}
export type CalcResult = CalcOk | CalcErr;

const MAX_RP = 1e12;
const fin = (n: number) => Number.isFinite(n);

/** Kelipatan pembulatan harga jual (ke atas). */
export const ROUND_TO = 100;

export function validate(input: CalcInput): string | null {
  if (!fin(input.hpp) || input.hpp < 0) return 'HPP harus berupa angka 0 atau lebih.';
  if (input.hpp > MAX_RP) return 'HPP terlalu besar.';
  if (!fin(input.diskonPct) || input.diskonPct < 0 || input.diskonPct >= 100)
    return 'Diskon harus antara 0% dan di bawah 100%.';
  for (const f of input.fees) {
    if (!fin(f.value) || f.value < 0) return `${f.label} tidak boleh negatif.`;
    if (f.kind === 'percent' && f.value >= 100) return `${f.label} harus di bawah 100%.`;
    if (f.kind === 'fixed' && f.value > MAX_RP) return `${f.label} terlalu besar.`;
    if (f.cap !== null && (!fin(f.cap) || f.cap < 0)) return `Batas maks ${f.label} tidak valid.`;
  }
  if (input.mode === 'harga') {
    if (!fin(input.profitPct) || input.profitPct < 0) return 'Target untung tidak boleh negatif.';
    if (input.basis === 'jual' && input.profitPct >= 100)
      return 'Target untung dari harga jual harus di bawah 100%.';
  } else {
    if (!fin(input.hargaJual) || input.hargaJual <= 0) return 'Isi harga jual lebih dari 0.';
    if (input.hargaJual > MAX_RP) return 'Harga jual terlalu besar.';
  }
  return null;
}

/** Hitung semua potongan dari harga final, dengan batas maksimum per biaya. */
export function deductionsFor(hargaFinal: number, fees: Fee[]): Deduction[] {
  return fees.map((f) => {
    if (f.kind === 'fixed') {
      return { id: f.id, label: f.label, kind: f.kind, pct: null, amount: f.value, capped: false };
    }
    const raw = (hargaFinal * f.value) / 100;
    const capped = f.cap !== null && raw > f.cap;
    return {
      id: f.id,
      label: f.label,
      kind: f.kind,
      pct: f.value,
      amount: capped ? (f.cap as number) : raw,
      capped,
    };
  });
}

/**
 * Cari harga final terkecil yang memenuhi target untung.
 * Biaya yang kena batas maks berubah jadi biaya tetap, lalu dihitung ulang
 * sampai stabil (paling banyak sejumlah biaya + 1 putaran).
 */
function solveHargaFinal(input: HargaInput): number | null {
  const p = input.profitPct / 100;
  const fixedTotal = input.fees.filter((f) => f.kind === 'fixed').reduce((s, f) => s + f.value, 0);
  const percentFees = input.fees.filter((f) => f.kind === 'percent' && f.value > 0);
  const capped = new Set<string>();

  let F = 0;
  for (let i = 0; i <= percentFees.length; i++) {
    let openPct = 0;
    let cappedSum = 0;
    for (const f of percentFees) {
      if (capped.has(f.id)) cappedSum += f.cap as number;
      else openPct += f.value / 100;
    }
    const base = fixedTotal + cappedSum;
    if (input.basis === 'jual') {
      const denom = 1 - openPct - p;
      if (denom <= 0) return null;
      F = (input.hpp + base) / denom;
    } else {
      const denom = 1 - openPct;
      if (denom <= 0) return null;
      F = (input.hpp * (1 + p) + base) / denom;
    }
    let changed = false;
    for (const f of percentFees) {
      if (!capped.has(f.id) && f.cap !== null && (F * f.value) / 100 > f.cap) {
        capped.add(f.id);
        changed = true;
      }
    }
    if (!changed) break;
  }
  return fin(F) && F > 0 ? F : null;
}

export function calculate(input: CalcInput): CalcResult {
  const err = validate(input);
  if (err) return { ok: false, error: err };

  const d = input.diskonPct / 100;
  let hargaJual: number;

  if (input.mode === 'harga') {
    const F = solveHargaFinal(input);
    if (F === null)
      return {
        ok: false,
        error: 'Total biaya persen + target untung sudah 100% atau lebih — harga tidak mungkin dicapai.',
      };
    hargaJual = Math.ceil(F / (1 - d) / ROUND_TO) * ROUND_TO;
  } else {
    hargaJual = input.hargaJual;
  }

  const hargaFinal = Math.round(hargaJual * (1 - d));
  const deductions = deductionsFor(hargaFinal, input.fees);
  const totalPotongan = deductions.reduce((s, x) => s + x.amount, 0);
  const untung = hargaFinal - totalPotongan - input.hpp;
  const adIds = new Set(input.fees.filter((f) => f.ads).map((f) => f.id));
  const biayaIklan = deductions.filter((x) => adIds.has(x.id)).reduce((s, x) => s + x.amount, 0);
  const untungSebelumIklan = untung + biayaIklan;
  const totalKeluar = input.hpp + totalPotongan;

  return {
    ok: true,
    hargaJual,
    hargaFinal,
    hpp: input.hpp,
    deductions,
    totalPotongan,
    totalPotonganPct: hargaFinal > 0 ? (totalPotongan / hargaFinal) * 100 : 0,
    untung,
    marginPct: hargaFinal > 0 ? (untung / hargaFinal) * 100 : 0,
    markupPct: input.hpp > 0 ? (untung / input.hpp) * 100 : 0,
    roiPct: totalKeluar > 0 ? (untung / totalKeluar) * 100 : 0,
    biayaIklan,
    roas: biayaIklan > 0 ? hargaFinal / biayaIklan : null,
    untungSebelumIklan,
    roasBep: untungSebelumIklan > 0 ? hargaFinal / untungSebelumIklan : null,
    maxIklan: Math.max(0, untungSebelumIklan),
  };
}
