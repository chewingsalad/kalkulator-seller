import { describe, expect, it } from 'vitest';
import { calculate, type CalcOk, type Fee } from './calc';
import { formatPct, formatRp, parsePct, parseRp } from './format';

const pct = (id: string, value: number, cap: number | null = null): Fee => ({
  id, label: id, kind: 'percent', value, cap,
});
const fix = (id: string, value: number): Fee => ({ id, label: id, kind: 'fixed', value, cap: null });

// Sama dengan default kalkulator contoh: 8% + 5% + Rp1.250 + Rp990
const contohFees = [pct('platform', 8), pct('dinamis', 5), fix('proses', 1250), fix('logistik', 990)];

const ok = (r: ReturnType<typeof calculate>): CalcOk => {
  if (!r.ok) throw new Error(r.error);
  return r;
};

describe('mode Hitung Harga Jual', () => {
  it('menghasilkan angka yang sama dengan kalkulator contoh', () => {
    const r = ok(calculate({ mode: 'harga', hpp: 50000, profitPct: 15, basis: 'jual', diskonPct: 0, fees: contohFees }));
    expect(r.hargaJual).toBe(72600);
    expect(Math.round(r.untung)).toBe(10922);
  });

  it('margin dari harga jual selalu ≥ target setelah pembulatan', () => {
    for (const hpp of [1000, 12345, 50000, 99999, 250000, 1_000_000]) {
      for (const target of [0, 5, 15, 30]) {
        const r = ok(calculate({ mode: 'harga', hpp, profitPct: target, basis: 'jual', diskonPct: 10, fees: contohFees }));
        expect(r.marginPct).toBeGreaterThanOrEqual(target - 1e-9);
        expect(r.hargaJual % 100).toBe(0);
      }
    }
  });

  it('basis HPP: untung terhadap HPP ≥ target', () => {
    const r = ok(calculate({ mode: 'harga', hpp: 80000, profitPct: 25, basis: 'hpp', diskonPct: 0, fees: contohFees }));
    expect(r.markupPct).toBeGreaterThanOrEqual(25);
    expect(r.markupPct).toBeLessThan(25.5);
  });

  it('menghormati batas maks komisi (cap)', () => {
    const fees = [pct('platform', 9), pct('dinamis', 5, 60000), fix('proses', 1250)];
    const r = ok(calculate({ mode: 'harga', hpp: 5_000_000, profitPct: 10, basis: 'jual', diskonPct: 0, fees }));
    const dinamis = r.deductions.find((d) => d.id === 'dinamis')!;
    expect(dinamis.capped).toBe(true);
    expect(dinamis.amount).toBe(60000);
    expect(r.marginPct).toBeGreaterThanOrEqual(10);
    // Harga tetap minimal: tanpa cap harganya pasti lebih mahal
    const tanpaCap = ok(calculate({ mode: 'harga', hpp: 5_000_000, profitPct: 10, basis: 'jual', diskonPct: 0, fees: [pct('platform', 9), pct('dinamis', 5), fix('proses', 1250)] }));
    expect(r.hargaJual).toBeLessThan(tanpaCap.hargaJual);
  });

  it('menolak kombinasi biaya + untung ≥ 100%', () => {
    const r = calculate({ mode: 'harga', hpp: 1000, profitPct: 50, basis: 'jual', diskonPct: 0, fees: [pct('a', 50)] });
    expect(r.ok).toBe(false);
    const r2 = calculate({ mode: 'harga', hpp: 1000, profitPct: 10, basis: 'hpp', diskonPct: 0, fees: [pct('a', 60), pct('b', 40)] });
    expect(r2.ok).toBe(false);
  });
});

describe('mode Hitung Balik', () => {
  it('menghitung harga final & untung dengan diskon', () => {
    const r = ok(calculate({ mode: 'balik', hpp: 50000, hargaJual: 75000, diskonPct: 10, fees: contohFees }));
    expect(r.hargaFinal).toBe(67500);
    expect(r.totalPotongan).toBeCloseTo(67500 * 0.13 + 2240);
    expect(r.untung).toBeCloseTo(67500 - (67500 * 0.13 + 2240) - 50000);
  });

  it('untung bisa negatif (rugi)', () => {
    const r = ok(calculate({ mode: 'balik', hpp: 50000, hargaJual: 51000, diskonPct: 0, fees: contohFees }));
    expect(r.untung).toBeLessThan(0);
  });
});

describe('ROI & ROAS', () => {
  const iklan = (v: number): Fee => ({ id: 'acos', label: 'acos', kind: 'percent', value: v, cap: null, ads: true });

  it('menghitung ROI, ROAS aktual, ROAS BEP & batas iklan', () => {
    // Shopee default: admin 10% + proses Rp1.250, iklan 10%
    const fees = [pct('admin', 10), fix('proses', 1250), iklan(10)];
    const r = ok(calculate({ mode: 'balik', hpp: 50000, hargaJual: 75000, diskonPct: 0, fees }));
    expect(r.biayaIklan).toBe(7500);
    expect(r.roas).toBeCloseTo(10);
    expect(r.untung).toBe(75000 - 7500 - 1250 - 7500 - 50000); // 8.750
    expect(r.untungSebelumIklan).toBe(16250);
    expect(r.maxIklan).toBe(16250);
    expect(r.roasBep).toBeCloseTo(75000 / 16250);
    expect(r.roiPct).toBeCloseTo((8750 / (50000 + 16250)) * 100);
  });

  it('tanpa iklan: ROAS null, ROAS BEP tetap dihitung', () => {
    const r = ok(calculate({ mode: 'balik', hpp: 50000, hargaJual: 75000, diskonPct: 0, fees: [pct('admin', 10), iklan(0)] }));
    expect(r.roas).toBeNull();
    expect(r.roasBep).toBeCloseTo(75000 / 17500);
  });

  it('kalau tanpa iklan pun rugi: ROAS BEP null & batas iklan 0', () => {
    const r = ok(calculate({ mode: 'balik', hpp: 50000, hargaJual: 50000, diskonPct: 0, fees: [pct('admin', 10), iklan(5)] }));
    expect(r.roasBep).toBeNull();
    expect(r.maxIklan).toBe(0);
  });
});

describe('validasi input', () => {
  it.each([
    [{ diskonPct: 100 }],
    [{ diskonPct: -1 }],
    [{ hpp: -5 }],
    [{ hpp: Number.NaN }],
  ])('menolak %o', (patch) => {
    const r = calculate({ mode: 'balik', hpp: 1000, hargaJual: 2000, diskonPct: 0, fees: contohFees, ...patch });
    expect(r.ok).toBe(false);
  });

  it('menolak biaya negatif atau ≥ 100%', () => {
    expect(calculate({ mode: 'balik', hpp: 1000, hargaJual: 2000, diskonPct: 0, fees: [pct('a', -1)] }).ok).toBe(false);
    expect(calculate({ mode: 'balik', hpp: 1000, hargaJual: 2000, diskonPct: 0, fees: [pct('a', 100)] }).ok).toBe(false);
  });
});

describe('format', () => {
  it('format & parse rupiah', () => {
    expect(formatRp(72600)).toBe('Rp 72.600');
    expect(formatRp(-1500)).toBe('−Rp 1.500');
    expect(parseRp('Rp 1.250.000')).toBe(1250000);
  });
  it('format & parse persen', () => {
    expect(formatPct(15.04)).toBe('15,0%');
    expect(parsePct('9,5')).toBe(9.5);
    expect(parsePct('')).toBe(0);
  });
});
