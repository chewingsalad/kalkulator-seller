# Kalkulator Seller

Kalkulator harga jual & untung bersih untuk seller **Shopee**, **Lazada**, dan **TikTok / Tokopedia**.

- **Hitung Harga Jual** — masukkan HPP + target untung, dapat saran harga jual (dibulatkan ke atas per Rp 100).
- **Hitung Balik** — masukkan harga jual, dapat untung bersih setelah semua potongan.
- Mendukung **batas maksimum potongan per item** (mis. komisi dinamis TikTok maks Rp 60.000).
- **Iklan & ROI** — ROI, ROAS aktual, ROAS balik modal, dan batas biaya iklan per pesanan.
- **Sidebar menu**: Hitung Harga Jual, Hitung Balik, Atur Potongan, Kebijakan Platform, Panduan & Istilah (di HP jadi navigasi bawah).
- **Bandingkan 3 platform** sekaligus dengan produk yang sama.
- Isian tersimpan otomatis di browser (localStorage), tidak dikirim ke mana pun.

## Menjalankan di komputer (Windows)

Butuh [Node.js LTS](https://nodejs.org) (versi 22 atau lebih baru).

```bash
npm install      # sekali saja
npm run dev      # buka http://localhost:5173
npm test         # jalankan tes rumus
npm run build    # hasil siap upload ada di folder dist/
```

## Mengubah tarif & kebijakan platform

Tarif default ada di **`src/platforms/index.ts`**; ringkasan kebijakan (halaman Kebijakan Platform) ada di **`src/content.ts`**. Ubah angkanya, jalankan `npm test`, lalu push.
Menambah biaya baru cukup dengan menambah satu baris `{ id, label, kind, value, cap?, optional?, hint? }`.

## Struktur

```
src/
├─ calc.ts            rumus murni (tanpa DOM) — mudah dites
├─ calc.test.ts       tes Vitest
├─ format.ts          format & parse Rupiah / persen
├─ state.ts           simpan/baca isian (data tersimpan divalidasi ulang)
├─ platforms/         tarif default tiap platform
├─ content.ts         ringkasan kebijakan platform + daftar istilah
├─ main.ts            tampilan & interaksi
└─ style.css
```

## Deploy ke GitHub Pages

1. Push repo ini ke GitHub (branch `main`).
2. Di repo: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Setiap push ke `main`, workflow menjalankan audit, tes, dan build — kalau lulus, otomatis tayang.

## Keamanan

- Tidak ada API key / rahasia — semua jalan di browser.
- Content Security Policy ketat di hasil build (hanya memuat file dari domain sendiri; font di-bundle, tanpa CDN).
- Tidak memakai `innerHTML` atau event handler inline.
- Workflow GitHub Actions memakai izin minimum; Dependabot memperbarui dependensi tiap minggu.

## Catatan

Perhitungan bersifat **estimasi**. Tarif asli tergantung kategori produk & status toko — selalu cek Seller Centre masing-masing platform.
