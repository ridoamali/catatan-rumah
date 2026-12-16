// Hitungan murni untuk Laporan (tanpa JSX/DOM) supaya bisa dites lewat node:test.

export type MonthlyRow = { month: string; expense: number; income: number };

/**
 * Rata-rata pengeluaran per bulan dari bulan LENGKAP saja: bulan berjalan
 * (belum selesai) dikeluarkan bila rentang ≥ 2 bulan. Rentang hanya bulan
 * berjalan → tetap dipakai (tidak ada pilihan lain), `lengkap` = false.
 */
export function rataBulanLengkap(monthly: MonthlyRow[], currentMonth: string) {
  const berjalan = monthly.some((m) => m.month === currentMonth);
  const dikecualikan = berjalan && monthly.length >= 2;
  const dipakai = dikecualikan ? monthly.filter((m) => m.month !== currentMonth) : monthly;
  const total = dipakai.reduce((s, m) => s + m.expense, 0);
  return {
    avg: dipakai.length ? Math.round(total / dipakai.length) : 0,
    bulan: dipakai.length,
    lengkap: dikecualikan || !berjalan,
    berjalan,
  };
}
