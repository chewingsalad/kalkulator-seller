const rp = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });
const pct = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const plain = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 });

/** 72600 → "Rp 72.600", -1500 → "−Rp 1.500" */
export function formatRp(n: number): string {
  const v = Math.round(n);
  const s = 'Rp ' + rp.format(Math.abs(v));
  return v < 0 ? '−' + s : s;
}

/** 15.04 → "15,0%" */
export function formatPct(n: number): string {
  return pct.format(n) + '%';
}

/** Angka untuk ditampilkan di dalam input: 50000 → "50.000", 9.5 → "9,5" */
export function formatInput(n: number, kind: 'rp' | 'pct'): string {
  if (!Number.isFinite(n)) return '';
  return kind === 'rp' ? rp.format(Math.round(n)) : plain.format(n);
}

/** "50.000" → 50000 (hanya angka) */
export function parseRp(s: string): number {
  const digits = s.replace(/\D/g, '');
  return digits === '' ? 0 : Number(digits);
}

/** "9,5" atau "9.5" → 9.5 */
export function parsePct(s: string): number {
  const cleaned = s.replace(/\s/g, '').replace(',', '.').replace(/[^0-9.]/g, '');
  if (cleaned === '' || cleaned === '.') return 0;
  const n = Number.parseFloat(cleaned);
  return Number.isFinite(n) ? n : Number.NaN;
}
