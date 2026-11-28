import type { FeeDef, Platform } from './types';

/*
 * Tarif default di bawah ini adalah titik awal yang wajar per November 2026.
 * Tarif asli tergantung kategori produk & status toko — semua bisa diubah di UI.
 * Kalau platform mengubah tarif, cukup edit file ini.
 */

const umum = (prefix: string): FeeDef[] => [
  { id: `${prefix}-affiliate`, label: 'Komisi Affiliator', kind: 'percent', value: 0, optional: true },
  { id: `${prefix}-acos`, label: 'ACOS / Biaya Iklan', kind: 'percent', value: 0, optional: true, ads: true, hint: 'ACOS 10% = ROAS 10×' },
  { id: `${prefix}-ops`, label: 'Biaya Operasional', kind: 'fixed', value: 0, optional: true, hint: 'Packing, gaji, dll per item' },
];

export const PLATFORMS: Platform[] = [
  {
    id: 'shopee',
    name: 'Shopee',
    short: 'Shopee',
    dot: '#ee4d2d',
    updated: 'Nov 2026',
    note: 'Biaya admin Shopee tergantung kategori (A–E) dan status toko (Non-Star, Star, Star+, Mall).',
    fees: [
      { id: 'sp-admin', label: 'Biaya Administrasi', kind: 'percent', value: 10, hint: 'Kategori A 10%; kategori lain lebih rendah' },
      { id: 'sp-proses', label: 'Biaya Proses Pesanan', kind: 'fixed', value: 1250 },
      { id: 'sp-ongkir', label: 'Gratis Ongkir XTRA', kind: 'percent', value: 0, cap: 10000, optional: true, hint: 'Isi jika ikut program' },
      { id: 'sp-promo', label: 'Promo XTRA / Cashback', kind: 'percent', value: 0, optional: true },
      { id: 'sp-spaylater', label: 'SPayLater XTRA 0%', kind: 'percent', value: 0, optional: true, hint: '2,5% (3 bln) · 4% (6 bln)' },
      { id: 'sp-preorder', label: 'Layanan Pre-Order', kind: 'percent', value: 0, optional: true, hint: '3% jika produk pre-order' },
      ...umum('sp'),
    ],
  },
  {
    id: 'lazada',
    name: 'Lazada',
    short: 'Lazada',
    dot: '#f57224',
    updated: 'Nov 2026',
    note: 'Komisi Lazada 2,5–10% sesuai kategori. Lazada mengumumkan penyesuaian komisi mulai 7 Des 2026 — cek Seller Center.',
    fees: [
      { id: 'lz-komisi', label: 'Komisi Kategori', kind: 'percent', value: 6, hint: 'Umumnya 2,5–10% sesuai kategori' },
      { id: 'lz-proses', label: 'Biaya Proses Pesanan', kind: 'fixed', value: 1250, hint: 'Untuk toko > 90 hari' },
      { id: 'lz-fsm', label: 'Free Shipping Max', kind: 'percent', value: 0, cap: 20000, optional: true, hint: 'Non-elektronik 1,5–6%; elektronik 4% maks Rp 10.000' },
      ...umum('lz'),
    ],
  },
  {
    id: 'tiktok',
    name: 'TikTok / Tokopedia',
    short: 'TikTok/Tokped',
    dot: '#111111',
    updated: 'Nov 2026',
    note: 'Komisi platform non-mall umumnya 9–10%; komisi dinamis 3–8% dengan batas maks Rp 60.000/item (sejak 16 Sep 2026).',
    fees: [
      { id: 'tt-platform', label: 'Komisi Platform', kind: 'percent', value: 9, hint: 'Non-mall 2,5–10%' },
      { id: 'tt-dinamis', label: 'Komisi Dinamis', kind: 'percent', value: 5, cap: 60000, hint: '3–8% sesuai kategori' },
      { id: 'tt-proses', label: 'Biaya Pemrosesan', kind: 'fixed', value: 1250 },
      { id: 'tt-logistik', label: 'Layanan Logistik', kind: 'fixed', value: 1000, hint: 'Tergantung berat & rute' },
      { id: 'tt-cashback', label: 'Cashback Bonus', kind: 'percent', value: 0, optional: true },
      { id: 'tt-live', label: 'Live / Voucher Extra', kind: 'percent', value: 0, optional: true },
      ...umum('tt'),
    ],
  },
];

export const getPlatform = (id: string): Platform =>
  PLATFORMS.find((p) => p.id === id) ?? PLATFORMS[0]!;
