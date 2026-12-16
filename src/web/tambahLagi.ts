// Logika murni "Simpan & tambah lagi" dan toast Urungkan (tanpa JSX agar bisa diuji di src/server/*.test.ts).

export const UNDO_TTL_MS = 5000;

type DraftFields = { amount: string; merchant: string; note: string; categoryId: string };

// Draf untuk entri berikutnya: nominal, toko, catatan, dan kategori dikosongkan;
// jenis dan tanggal dipertahankan (belanja beruntun biasanya pada hari dan jenis yang sama).
// Kategori ikut kosong karena terikat ke toko yang baru saja direset.
export function resetForNext<T extends DraftFields>(d: T): T {
  return { ...d, amount: "", merchant: "", note: "", categoryId: "" };
}

export type SavedOpts = { id?: string; again?: boolean };

// Keputusan setelah simpan. Bulan selalu pindah ke bulan tanggal yang disimpan,
// termasuk pada "tambah lagi": daftar di balik sheet langsung menampilkan entri
// yang baru dicatat, dan tanggal draf dipertahankan sehingga entri berikutnya
// jatuh di bulan yang sama (tidak ada lompatan susulan).
// Urungkan hanya ditawarkan bila ada id: transaksi baru (bukan ubah/hapus/scan).
export function planAfterSave(occurredOn: string, opts: SavedOpts = {}) {
  return { month: occurredOn.slice(0, 7), closeSheet: !opts.again, undoId: opts.id ?? null };
}
