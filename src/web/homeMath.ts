// Hitungan murni untuk Beranda (tanpa JSX/DOM) supaya bisa dites lewat node:test.

export type Tone = "ok" | "warn" | "neg";

export function daysInMonth(month: string) {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** Bulan yang dilihat relatif terhadap hari ini ("YYYY-MM-DD", zona Jakarta). */
export function monthPhase(month: string, today: string): "past" | "current" | "future" {
  const cur = today.slice(0, 7);
  return month < cur ? "past" : month > cur ? "future" : "current";
}

/** Warna bar: ok < 80%, warn 80–100%, neg > 100%. Dasar nol/negatif dianggap ok. */
export function usageTone(spent: number, base: number): Tone {
  if (base <= 0) return "ok";
  const r = spent / base;
  return r > 1 ? "neg" : r >= 0.8 ? "warn" : "ok";
}

/** Selisih terhadap batas: positif = sisa, negatif = lewat. */
export const remaining = (base: number, spent: number) => base - spent;

/**
 * Sisa bulan: anggaran − pengeluaran; tanpa anggaran jatuh ke pemasukan − pengeluaran;
 * tanpa keduanya null (hero disembunyikan).
 */
export function sisaBulan(s: { budgetTotal: number; income: number; expense: number }) {
  if (s.budgetTotal > 0) return { sisa: s.budgetTotal - s.expense, base: s.budgetTotal, basis: "anggaran" as const };
  if (s.income > 0) return { sisa: s.income - s.expense, base: s.income, basis: "pemasukan" as const };
  return null;
}

/**
 * Jatah per hari: hanya bulan berjalan dan sisa tidak negatif.
 * hariTersisa menghitung hari ini (hari terakhir bulan = 1, jadi tidak pernah bagi nol).
 */
export function perHari(month: string, today: string, sisa: number) {
  if (monthPhase(month, today) !== "current" || sisa < 0) return null;
  const hariTersisa = daysInMonth(month) - Number(today.slice(8, 10)) + 1;
  return { hariTersisa, perHari: Math.floor(sisa / hariTersisa) };
}

/** Meter anggaran: buang anggaran 0, urut pemakaian menurun; seri sama stabil menurut nama. */
export function urutMeter<T extends { categoryId: string; name: string; spent: number; budget: number }>(cats: T[]): T[] {
  return cats
    .filter((c) => c.budget > 0)
    .sort((a, b) =>
      b.spent / b.budget - a.spent / a.budget ||
      a.name.localeCompare(b.name, "id") ||
      a.categoryId.localeCompare(b.categoryId));
}
