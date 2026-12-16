import { useEffect, useState } from "react";
import { api, type TxList } from "./api";
import { ChartCard, GroupedBars, RankBars } from "./charts";
import { currentMonth, dateLabel, formatNum, formatRp, shiftMonth } from "./format";
import { rataBulanLengkap } from "./reportMath";
import { categoryEmoji, categoryTint, CatDot, Icon, Sheet } from "./ui";

type Report = {
  from: string; to: string; months: string[];
  totals: { expense: number; income: number; net: number; avgMonthlyExpense: number };
  monthly: { month: string; expense: number; income: number }[];
  byCategory: { categoryId: string; name: string; total: number; count: number }[];
  byMember: { userId: string; name: string; total: number; count: number }[];
  topMerchants: { name: string; total: number; count: number }[];
  itemPrices: {
    name: string; times: number; firstPrice: number; firstOn: string; lastPrice: number; lastOn: string;
    minPrice: number; maxPrice: number; changePct: number;
  }[];
};

type Preset = "3" | "6" | "12" | "ytd";
const PRESETS: { key: Preset; label: string }[] = [
  { key: "3", label: "3 bln" },
  { key: "6", label: "6 bln" },
  { key: "12", label: "12 bln" },
  { key: "ytd", label: "Tahun ini" },
];

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const MONTHS_LONG = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const SOURCE_LABEL: Record<string, string> = { scan: "Scan", telegram: "Telegram", import: "Impor" };
const mShort = (m: string, withYear: boolean) => {
  const [y, mm] = m.split("-").map(Number);
  return withYear ? `${MONTHS_SHORT[mm - 1]} ${String(y).slice(2)}` : MONTHS_SHORT[mm - 1];
};
const mLong = (m: string) => {
  const [y, mm] = m.split("-").map(Number);
  return `${MONTHS_LONG[mm - 1]} ${y}`;
};
const dShort = (d: string) => {
  const [, mm, dd] = d.split("-").map(Number);
  return `${dd} ${MONTHS_SHORT[mm - 1]} ${d.slice(2, 4)}`;
};

function rangeFor(p: Preset) {
  const to = currentMonth();
  if (p === "ytd") return { from: `${to.slice(0, 4)}-01`, to };
  return { from: shiftMonth(to, -(Number(p) - 1)), to };
}

export default function ReportsPage({ onGoAI }: { onGoAI?: () => void }) {
  const [preset, setPreset] = useState<Preset>("6");
  const [r, setR] = useState<Report | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Kategori yang dipilih → daftar transaksinya pada rentang laporan.
  const [sel, setSel] = useState<{ categoryId: string; name: string } | null>(null);
  const [catTx, setCatTx] = useState<TxList | null>(null);
  const [catLoading, setCatLoading] = useState(false);
  const [catError, setCatError] = useState<string | null>(null);

  useEffect(() => {
    const { from, to } = rangeFor(preset);
    setError(null);
    setSel(null);
    api<Report>(`/api/reports?from=${from}&to=${to}`).then(setR).catch((e) => setError(e.message));
  }, [preset]);

  // Detail transaksi per kategori memakai endpoint transaksi yang sudah ada:
  // rentang bulan laporan → tanggal awal s.d. awal bulan berikutnya (to eksklusif).
  useEffect(() => {
    if (!sel || !r) return;
    let alive = true;
    setCatTx(null);
    setCatError(null);
    setCatLoading(true);
    const params = new URLSearchParams({
      from: `${r.from}-01`,
      to: `${shiftMonth(r.to, 1)}-01`,
      kind: "expense",
      categoryId: sel.categoryId,
      limit: "500",
    });
    api<TxList>(`/api/transactions?${params}`)
      .then((d) => { if (alive) setCatTx(d); })
      .catch((e) => { if (alive) setCatError(e.message); })
      .finally(() => { if (alive) setCatLoading(false); });
    return () => { alive = false; };
  }, [sel, r]);

  const openCategory = (c: { categoryId: string; name: string }) => setSel(c);

  const cur = currentMonth();
  const rata = r ? rataBulanLengkap(r.monthly, cur) : null;
  const avgLabel = rata?.lengkap ? "rata-rata bulan lengkap" : "rata-rata";
  const partialNote = r?.monthly.some((m) => m.month === cur) ? `*${MONTHS_LONG[Number(cur.slice(5)) - 1]} belum selesai` : null;
  const empty = r && r.totals.expense === 0 && r.totals.income === 0;

  return (
    <div className="viz-root">
      <div className="page-head">
        <h1>Laporan</h1>
        <div className="seg small" role="radiogroup" aria-label="Rentang waktu">
          {PRESETS.map((p) => (
            <button key={p.key} type="button" role="radio" aria-checked={preset === p.key} className={preset === p.key ? "on" : undefined} onClick={() => setPreset(p.key)}>
              {p.label}
            </button>
          ))}
        </div>
      </div>
      {onGoAI && (
        <button type="button" className="ai-shortcut" onClick={onGoAI}>
          <Icon name="sparkle" size={18} />
          <span className="grow">
            <strong>Analisa AI</strong>
            <small>Sorotan, janggal, dan saran hemat dari data pengeluaranmu.</small>
          </span>
          <Icon name="chevronRight" size={16} />
        </button>
      )}
      {error && <p className="error" role="alert">{error}</p>}

      {r && (
        <>
          <p className="lede report-range">{mLong(r.from)} – {mLong(r.to)}</p>
          <div className="totals totals-4" data-testid="report-totals">
            <div><span>Total keluar</span><strong className="num">{formatRp(r.totals.expense)}</strong></div>
            <div><span>{rata?.lengkap ? "Rata-rata bulan lengkap" : "Rata-rata / bulan"}</span><strong className="num">{formatRp(rata?.avg ?? 0)}</strong></div>
            <div><span>Total masuk</span><strong className="num">{formatRp(r.totals.income)}</strong></div>
            <div><span>Selisih</span><strong className={`num ${r.totals.net < 0 ? "neg" : ""}`}>{r.totals.net < 0 ? "−" : ""}{formatRp(Math.abs(r.totals.net))}</strong></div>
          </div>

          {empty ? (
            <div className="empty"><p>Belum ada transaksi di rentang ini.</p></div>
          ) : (
            <>
              <ChartCard
                title="Tren bulanan"
                sub="Pengeluaran dan pemasukan per bulan"
                chart={
                  <GroupedBars
                    data={r.monthly}
                    series={[
                      { key: "expense", label: "Keluar", colorVar: "--series-1" },
                      { key: "income", label: "Masuk", colorVar: "--series-2", outlineVar: "--pos" },
                    ]}
                    avgLine={rata && rata.avg > 0 ? { value: rata.avg, label: avgLabel } : undefined}
                    partial={(d) => d.month === cur}
                    xLabel={(d, i) => mShort(String(d.month), i === 0 || String(d.month).endsWith("-01"))}
                    xLabelLong={(d) => mLong(String(d.month))}
                    ariaLabel={`Grafik pengeluaran dan pemasukan per bulan, ${mLong(r.from)} sampai ${mLong(r.to)}.${partialNote ? ` ${partialNote.slice(1)}.` : ""}`}
                  />
                }
                note={partialNote}
                table={
                  <table className="table data-table">
                    <thead><tr><th>Bulan</th><th className="right">Keluar</th><th className="right">Masuk</th></tr></thead>
                    <tbody>
                      {r.monthly.map((m) => (
                        <tr key={m.month}><td>{mLong(m.month)}{m.month === cur ? "*" : ""}</td><td className="right num">{formatRp(m.expense)}</td><td className="right num">{formatRp(m.income)}</td></tr>
                      ))}
                    </tbody>
                    {rata && rata.avg > 0 && (
                      <tfoot><tr><td>{avgLabel[0].toUpperCase() + avgLabel.slice(1)}</td><td className="right num">{formatRp(rata.avg)}</td><td /></tr></tfoot>
                    )}
                  </table>
                }
              />

              <div className="report-grid">
                {r.byCategory.length > 0 && (
                  <ChartCard
                    title="Per kategori"
                    sub="Porsi pengeluaran — klik kategori untuk melihat transaksinya"
                    chart={
                      <RankBars
                        ariaLabel="Pengeluaran per kategori"
                        onSelect={(key) => {
                          const c = r.byCategory.find((x) => x.categoryId === key);
                          if (c) openCategory(c);
                        }}
                        rows={r.byCategory.map((c) => ({
                          key: c.categoryId, label: c.name, value: c.total,
                          lead: categoryEmoji(c.categoryId === "none" ? null : c.name), tint: categoryTint(c.categoryId === "none" ? null : c.name),
                          sub: `${c.count} transaksi · klik untuk detail`,
                        }))}
                      />
                    }
                    table={
                      <table className="table data-table">
                        <thead>
                          <tr><th>Kategori</th><th className="right">Transaksi</th><th className="right">Total</th></tr>
                        </thead>
                        <tbody>
                          {r.byCategory.map((c) => (
                            <tr
                              key={c.categoryId}
                              className="clickable"
                              tabIndex={0}
                              role="button"
                              aria-label={`${c.name}: ${c.count} transaksi, ${formatRp(c.total)}. Buka daftar transaksi.`}
                              onClick={() => openCategory(c)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  openCategory(c);
                                }
                              }}
                            >
                              <td>{c.name}</td>
                              <td className="right num">{c.count}</td>
                              <td className="right num">{formatRp(c.total)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    }
                  />
                )}
                {r.byMember.length > 0 && (
                  <ChartCard
                    title="Per anggota"
                    sub="Pengeluaran yang dicatat tiap anggota"
                    chart={
                      <RankBars
                        ariaLabel="Pengeluaran per anggota"
                        rows={r.byMember.map((m) => ({
                          key: m.userId, label: m.name, value: m.total,
                          lead: <span className="avatar">{m.name.slice(0, 1).toUpperCase()}</span>,
                          sub: `${m.count} transaksi`,
                        }))}
                      />
                    }
                  />
                )}
              </div>

              {r.topMerchants.length > 0 && (
                <ChartCard
                  title="Toko teratas"
                  chart={
                    <RankBars
                      ariaLabel="Toko dengan pengeluaran terbesar"
                      rows={r.topMerchants.map((m, i) => ({ key: `${i}`, label: m.name, value: m.total, sub: `${m.count}× belanja` }))}
                    />
                  }
                />
              )}

              <section className="block">
                <div className="block-head">
                  <div>
                    <h2>Perubahan harga barang</h2>
                    <p className="chart-sub">Barang dari nota yang dibeli 2 kali atau lebih, harga satuan pertama vs terakhir</p>
                  </div>
                </div>
                {r.itemPrices.length === 0 ? (
                  <p className="hint">Belum cukup data. Scan nota belanja rutin agar perubahan harga terlihat.</p>
                ) : (
                  <table className="table data-table price-table">
                    <thead>
                      <tr><th>Barang</th><th className="right">Awal</th><th className="right">Terakhir</th><th className="right">Perubahan</th></tr>
                    </thead>
                    <tbody>
                      {r.itemPrices.map((p) => (
                        <tr key={p.name}>
                          <td>
                            <span className="item-name-cell">{p.name}</span>
                            <span className="item-meta">{p.times}× dibeli, {dShort(p.firstOn)} – {dShort(p.lastOn)}</span>
                          </td>
                          <td className="right num">{formatNum(p.firstPrice)}</td>
                          <td className="right num">{formatNum(p.lastPrice)}</td>
                          <td className="right">
                            <span className={`change ${p.changePct > 0 ? "up" : p.changePct < 0 ? "down" : ""}`}>
                              {p.changePct > 0 ? "▲ +" : p.changePct < 0 ? "▼ " : "■ "}
                              {String(p.changePct).replace(".", ",")}%
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </section>
            </>
          )}
        </>
      )}

      <Sheet
        open={sel !== null}
        title={sel ? `Transaksi · ${sel.name}` : "Transaksi"}
        onClose={() => setSel(null)}
      >
        <div className="cat-tx-sheet">
          {catLoading && <p className="center-inline muted">Memuat transaksi…</p>}
          {catError && <p className="error" role="alert">{catError}</p>}
          {catTx && !catLoading && (
            <>
              <p className="cat-tx-summary">
                <span>{r ? `${mLong(r.from)} – ${mLong(r.to)}` : ""}</span>
                <span><strong className="num">{formatNum(catTx.totals.count)}</strong> transaksi · <strong className="num">{formatRp(catTx.totals.expense)}</strong></span>
              </p>
              {catTx.items.length === 0 ? (
                <p className="hint">Tidak ada transaksi pada rentang ini.</p>
              ) : (
                <ul className="tx-rows cat-tx-rows">
                  {catTx.items.map((t) => (
                    <li key={t.id} className="cat-tx-item">
                      <CatDot name={t.categoryName} kind={t.kind} />
                      <span className="tx-text">
                        <span className="tx-title">{t.merchant || (t.kind === "income" ? "Pemasukan" : "Pengeluaran")}</span>
                        <span className="tx-meta">
                          {[dateLabel(t.occurredOn), SOURCE_LABEL[t.source], t.userName, t.note].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                      <span className="tx-amount num expense">−{formatRp(t.amount)}</span>
                    </li>
                  ))}
                </ul>
              )}
              {catTx.totals.count > catTx.items.length && (
                <p className="hint">Menampilkan {formatNum(catTx.items.length)} dari {formatNum(catTx.totals.count)} transaksi. Persempit rentang waktu untuk melihat sisanya.</p>
              )}
            </>
          )}
        </div>
      </Sheet>
    </div>
  );
}
