export type FeeKind = 'percent' | 'fixed';

/** Satu komponen biaya platform. */
export interface FeeDef {
  id: string;
  label: string;
  kind: FeeKind;
  /** Nilai default: persen (mis. 9 = 9%) atau Rupiah untuk biaya tetap. */
  value: number;
  /** Batas maksimum potongan per item dalam Rupiah (hanya untuk biaya persen). */
  cap?: number;
  /** Biaya program / opsional — ditampilkan di kartu terpisah. */
  optional?: boolean;
  /** Biaya iklan — dipakai untuk menghitung ROAS. */
  ads?: boolean;
  hint?: string;
}

export type PlatformId = 'tiktok' | 'shopee' | 'lazada';

export interface Platform {
  id: PlatformId;
  name: string;
  /** Nama pendek untuk layar sempit. */
  short: string;
  /** Warna penanda kecil di tab (bukan logo). */
  dot: string;
  /** Kapan tarif default terakhir dicek. */
  updated: string;
  note: string;
  fees: FeeDef[];
}
