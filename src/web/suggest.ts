// Logika murni saran cepat untuk TxSheet (tanpa JSX/DOM agar bisa diuji di node:test).
import type { Category, Kind, Transaction } from "./api";

export type HistoryTx = Pick<Transaction, "kind" | "categoryId" | "merchant" | "occurredOn">;

export const TOP_CATEGORIES = 5;
export const QUICK_AMOUNTS = [10_000, 20_000, 50_000] as const;
const MAX_AMOUNT = 1_000_000_000_000;

/** Tanggal YYYY-MM-DD, `days` hari sebelum `today` (UTC murni, tanpa zona waktu perangkat). */
export function daysAgo(today: string, days: number): string {
  const [y, m, d] = today.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d - days)).toISOString().slice(0, 10);
}

/** Urut menurun menurut jumlah transaksi per kategori; seri dan kategori tanpa riwayat tetap urutan asal (stabil). */
export function rankCategories<C extends Pick<Category, "id">>(cats: C[], txs: Pick<HistoryTx, "categoryId">[]): C[] {
  const count = new Map<string, number>();
  for (const t of txs) if (t.categoryId) count.set(t.categoryId, (count.get(t.categoryId) ?? 0) + 1);
  return cats
    .map((c, i) => ({ c, i, n: count.get(c.id) ?? 0 }))
    .sort((a, b) => b.n - a.n || a.i - b.i)
    .map((x) => x.c);
}

/** Pisahkan `top` pertama dan sisanya; kategori terpilih yang ada di sisa tetap ditampilkan di bagian atas. */
export function splitCategories<C extends { id: string }>(ranked: C[], selectedId: string, top = TOP_CATEGORIES) {
  const shown = ranked.slice(0, top);
  let rest = ranked.slice(top);
  const sel = rest.find((c) => c.id === selectedId);
  if (sel) {
    shown.push(sel);
    rest = rest.filter((c) => c !== sel);
  }
  return { shown, rest };
}

const norm = (s: string) => s.trim().toLocaleLowerCase("id-ID");

/** Toko unik (tampilan transaksi terbaru) untuk satu jenis, terbanyak dipakai dulu. */
export function merchantSuggestions(txs: HistoryTx[], kind: Kind, max = 30): string[] {
  const seen = new Map<string, { name: string; n: number; i: number }>();
  txs.forEach((t, i) => {
    if (t.kind !== kind || !t.merchant?.trim()) return;
    const key = norm(t.merchant);
    const cur = seen.get(key);
    if (cur) cur.n++;
    else seen.set(key, { name: t.merchant.trim(), n: 1, i });
  });
  return [...seen.values()].sort((a, b) => b.n - a.n || a.i - b.i).slice(0, max).map((x) => x.name);
}

/** Kategori terakhir dipakai toko ini. `txs` harus berurutan terbaru dulu (urutan API). */
export function lastCategoryForMerchant(txs: HistoryTx[], kind: Kind, merchant: string): string | null {
  const key = norm(merchant);
  if (!key) return null;
  for (const t of txs) {
    if (t.kind === kind && t.categoryId && t.merchant && norm(t.merchant) === key) return t.categoryId;
  }
  return null;
}

/** Nominal baru = nominal sekarang (null = 0) + `delta`, dibatasi agar tetap valid di server. */
export function addToAmount(current: number | null, delta: number): number {
  return Math.min((current ?? 0) + delta, MAX_AMOUNT);
}
