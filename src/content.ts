import type { PlatformId } from './platforms/types';

export interface Source {
  label: string;
  url: string;
}

export interface Policy {
  title: string;
  detail: string;
  /** Kapan berlaku, teks bebas. */
  since?: string;
  /** Biaya opsional (program) atau wajib. */
  tag: 'wajib' | 'program' | 'info' | 'akan datang';
  source?: Source;
}

export interface PlatformPolicy {
  checked: string;
  sellerCenter: Source;
  items: Policy[];
}

/*
 * Ringkasan kebijakan biaya — diparafrasekan dari sumber publik, dicek Nov 2026.
 * Kalau ada perubahan, edit di sini (dan tarif default di platforms/index.ts).
 */
export const POLICIES: Record<PlatformId, PlatformPolicy> = {
  shopee: {
    checked: '28 Nov 2026',
    sellerCenter: { label: 'Seller Centre Shopee', url: 'https://seller.shopee.co.id/' },
    items: [
      {
        tag: 'wajib',
        title: 'Biaya administrasi per kategori',
        since: '1 Jan 2026',
        detail:
          'Besarnya ditentukan kategori produk (A–E) dan status toko (Non-Star, Star, Star+, Mall). Kategori A seperti fashion & FMCG kena 10%, kategori lain lebih rendah.',
        source: { label: 'Metro TV News', url: 'https://www.metrotvnews.com/read/NxGCP3en-shopee-kerek-biaya-admin-mulai-2026-segini-nominalnya' },
      },
      {
        tag: 'info',
        title: 'Biaya admin dihitung dari harga netto',
        detail: 'Persentase admin dikalikan harga setelah diskon, bukan harga coret. Kalkulator ini juga menghitung dari harga final.',
        source: { label: 'Metro TV News', url: 'https://www.metrotvnews.com/read/NxGCP3en-shopee-kerek-biaya-admin-mulai-2026-segini-nominalnya' },
      },
      {
        tag: 'wajib',
        title: 'Biaya proses pesanan Rp 1.250',
        since: '20 Jul 2025',
        detail:
          'Dikenakan per pesanan yang selesai, untuk semua tipe penjual. Penjual Non-Star baru bebas biaya ini untuk 50 pesanan pertama. Kalau satu pesanan berisi beberapa produk, biayanya dibagi rata per kuantitas.',
        source: { label: 'Bisnis.com', url: 'https://teknologi.bisnis.com/read/20250625/84/1887915/shopee-berlakukan-biaya-baru-ke-seller-sebesar-rp1250-per-transaksi' },
      },
      {
        tag: 'program',
        title: 'Gratis Ongkir XTRA',
        detail: 'Program opsional. Contoh hitungan publik memakai sekitar 5,5% dengan batas Rp 10.000 per produk — cek angka pasti di Seller Centre.',
        source: { label: 'desakarangbendo.id', url: 'https://desakarangbendo.id/berita-ekonomi-bisnis/1520472484/biaya-admin-shopee-2026-naik-jadi-10-ini-hitungannya-untuk-seller-dan-strategi-agar-tetap-cuan/' },
      },
      {
        tag: 'program',
        title: 'Biaya layanan SPayLater XTRA 0%',
        since: 'Jan 2026',
        detail: 'Dibebankan ke penjual untuk pesanan yang dibayar dengan SPayLater cicilan 0%: 2,5% untuk tenor 3 bulan, 4% untuk tenor 6 bulan.',
        source: { label: 'Katadata', url: 'https://katadata.co.id/amp/digital/e-commerce/6937d0df005bd/biaya-admin-seller-shopee-berubah-mulai-januari-2026-ada-tambahan-biaya-baru/' },
      },
      {
        tag: 'program',
        title: 'Biaya layanan pre-order 3%',
        since: 'Jan 2026',
        detail: 'Untuk produk berstatus pre-order, dihitung per kuantitas produk.',
        source: { label: 'desakarangbendo.id', url: 'https://desakarangbendo.id/berita-ekonomi-bisnis/1520472484/biaya-admin-shopee-2026-naik-jadi-10-ini-hitungannya-untuk-seller-dan-strategi-agar-tetap-cuan/' },
      },
    ],
  },
  lazada: {
    checked: '28 Nov 2026',
    sellerCenter: { label: 'Lazada Seller Center', url: 'https://sellercenter.lazada.co.id/' },
    items: [
      {
        tag: 'wajib',
        title: 'Komisi per kategori',
        since: '1 Feb 2026',
        detail: 'Umumnya 2,5%–10% tergantung kategori dan status toko.',
        source: { label: 'Kalkgo', url: 'https://kalkgo.com/id/panduan/perbandingan-biaya-marketplace-2026' },
      },
      {
        tag: 'wajib',
        title: 'Biaya proses pesanan Rp 1.250',
        detail: 'Per pesanan yang selesai (sudah termasuk pajak), untuk penjual yang sudah bergabung lebih dari 90 hari.',
        source: { label: 'Salesmetrix', url: 'https://salesmetrix.id/blog/biaya-admin-lazada' },
      },
      {
        tag: 'program',
        title: 'Free Shipping Max',
        detail: 'Program opsional. Non-elektronik 1,5%–6% dengan batas Rp 20.000 per produk; elektronik 4% dengan batas Rp 10.000 per produk (termasuk PPN).',
        source: { label: 'Everpro', url: 'https://everpro.id/blog/learning-management/tips-trick/biaya-admin-lazada/' },
      },
      {
        tag: 'akan datang',
        title: 'Penyesuaian komisi kategori',
        since: '7 Des 2026',
        detail: 'Lazada mengumumkan perubahan komisi per kategori untuk penjual Marketplace (LazMall menyusul 1 Jan 2027). Rinciannya cek di Seller Center.',
        source: { label: 'TakarLaba', url: 'https://takarlaba.com/tarif' },
      },
    ],
  },
  tiktok: {
    checked: '28 Nov 2026',
    sellerCenter: { label: 'Seller Center TikTok Shop by Tokopedia', url: 'https://shop-id.tokopedia.com/business/id' },
    items: [
      {
        tag: 'wajib',
        title: 'Komisi platform',
        detail: 'Non-mall 2,5%–10% (kebanyakan 9%–10%); toko Mall 2,5%–12,2%.',
        source: { label: 'Katadata', url: 'https://katadata.co.id/amp/digital/e-commerce/6a0ef99509505/pemerintah-soroti-dugaan-abuse-market-e-commerce-kppu-akan-dilibatkan' },
      },
      {
        tag: 'wajib',
        title: 'Komisi dinamis maks Rp 60.000 per item',
        since: '16 Sep 2026',
        detail:
          'Tarif 3%–8% tergantung kategori (elektronik 3%), batas turun dari Rp 650.000 ke Rp 60.000 per item. Tidak dikembalikan meski pesanan diretur atau di-refund.',
        source: { label: 'Metro TV News', url: 'https://www.metrotvnews.com/read/k8oCQyP4-komisi-tiktok-shop-dipangkas-maksimal-rp60-ribu-item' },
      },
      {
        tag: 'wajib',
        title: 'Biaya layanan logistik',
        since: '1 Mei 2026',
        detail:
          'Dihitung per pesanan berdasarkan berat & rute. Sebelum pajak tidak lebih dari Rp 5.055 per pesanan di TikTok Shop dan Rp 10.110 di Tokopedia.',
        source: { label: 'Katadata', url: 'https://katadata.co.id/digital/e-commerce/6a0a8ae3741b3/tiktok-shop-tokopedia-sesuaikan-biaya-admin-seller-per-18-mei-ada-yang-naik' },
      },
      {
        tag: 'info',
        title: 'Biaya retur ditanggung sebagian',
        since: '1 Jun 2026',
        detail: 'Penjual ikut menanggung biaya retur hingga Rp 5.000, kecuali kerusakan karena pihak logistik. Belum masuk hitungan kalkulator — tambahkan ke Biaya Operasional kalau tingkat retur tinggi.',
        source: { label: 'Bisnis.com', url: 'https://ekonomi.bisnis.com/read/20260521/12/1975519/menteri-maman-bakal-panggil-tiktok-buntut-kenaikan-biaya' },
      },
    ],
  },
};

export interface Term {
  term: string;
  desc: string;
  keywords?: string;
}

export const GLOSSARY: Term[] = [
  { term: 'HPP / Modal', desc: 'Harga Pokok Penjualan: total biaya untuk mendapatkan satu produk siap jual — harga beli/produksi plus ongkos sampai barang ada di gudangmu.', keywords: 'modal biaya pokok' },
  { term: 'Harga jual', desc: 'Harga yang kamu pasang di etalase, sebelum diskon (harga coret).', keywords: 'harga etalase coret' },
  { term: 'Harga final', desc: 'Harga yang benar-benar dibayar pembeli setelah diskon. Hampir semua potongan platform dihitung dari angka ini.', keywords: 'netto setelah diskon' },
  { term: 'Hitung Harga Jual', desc: 'Mode untuk mencari harga jual: isi HPP dan target untung, kalkulator mencarikan harga yang menutup semua potongan. Hasilnya dibulatkan ke atas per Rp 100.', keywords: 'mode saran harga' },
  { term: 'Hitung Balik', desc: 'Mode untuk mengecek untung dari harga yang sudah kamu tentukan: isi HPP dan harga jual, kalkulator menghitung untung bersih setelah semua potongan.', keywords: 'mode cek untung' },
  { term: 'Margin', desc: 'Untung bersih dibagi harga final. Margin 15% artinya dari setiap Rp 100 yang dibayar pembeli, Rp 15 jadi untungmu.', keywords: 'persen untung dari harga jual' },
  { term: 'Untung dari HPP (markup)', desc: 'Untung bersih dibagi HPP. Modal Rp 50.000 dengan untung Rp 10.000 berarti 20% dari HPP.', keywords: 'markup persen dari modal' },
  { term: 'Biaya persen', desc: 'Potongan yang dihitung sebagai persentase harga final, misalnya biaya admin atau komisi.', keywords: 'komisi admin' },
  { term: 'Biaya tetap', desc: 'Potongan dengan nominal tetap per pesanan, misalnya biaya proses pesanan Rp 1.250 atau biaya operasional.', keywords: 'fixed rupiah' },
  { term: 'Batas maks (cap)', desc: 'Batas atas potongan per item. Kalau persentase × harga melebihi batas, yang dipotong hanya sebesar batasnya — kalkulator menandainya “kena batas maks”.', keywords: 'cap maksimum plafon' },
  { term: 'ACOS', desc: 'Advertising Cost of Sales: biaya iklan dibagi penjualan dari iklan. ACOS 10% berarti tiap Rp 100 penjualan butuh Rp 10 iklan.', keywords: 'iklan biaya iklan ads' },
  { term: 'ROAS', desc: 'Return on Ad Spend: penjualan dibagi biaya iklan. ROAS 10× berarti tiap Rp 1 iklan menghasilkan Rp 10 penjualan. ROAS = 100 ÷ ACOS.', keywords: 'iklan gmv max ads' },
  { term: 'ROAS balik modal', desc: 'ROAS minimum supaya iklan tidak membuatmu rugi. Pasang target ROAS iklan di atas angka ini.', keywords: 'bep break even iklan' },
  { term: 'Batas biaya iklan', desc: 'Biaya iklan maksimum per pesanan sebelum untung habis. Sama dengan untung bersih sebelum iklan.', keywords: 'maks iklan' },
  { term: 'ROI', desc: 'Return on Investment: untung bersih dibagi total uang yang keluar (HPP + semua potongan). ROI 13% artinya tiap Rp 100 yang keluar kembali dengan untung Rp 13.', keywords: 'return investasi' },
];
