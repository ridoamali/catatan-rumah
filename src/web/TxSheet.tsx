import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { api, ApiError, type Category, type Kind, type Transaction } from "./api";
import { formatNum, parseAmount, todayJakarta } from "./format";
import { QUICK_AMOUNTS, addToAmount, daysAgo, lastCategoryForMerchant, merchantSuggestions, rankCategories, splitCategories, type HistoryTx } from "./suggest";
import { resetForNext, type SavedOpts } from "./tambahLagi";
import { CatDot, Sheet } from "./ui";

type Detail = {
  items: { name: string; qty: number; unitPrice: number | null; total: number }[];
  receipt: { status: "local" | "pending" | "archived" | "failed"; url: string } | null;
};

type Draft = { kind: Kind; amount: string; occurredOn: string; categoryId: string; merchant: string; note: string };

const fromTx = (t: Transaction): Draft => ({
  kind: t.kind, amount: formatNum(t.amount), occurredOn: t.occurredOn,
  categoryId: t.categoryId ?? "", merchant: t.merchant ?? "", note: t.note ?? "",
});
const blank = (kind: Kind): Draft => ({ kind, amount: "", occurredOn: todayJakarta(), categoryId: "", merchant: "", note: "" });

// Riwayat 30 hari untuk urutan kategori & saran toko; cache modul agar tidak menembak ulang tiap sheet dibuka.
const HISTORY_TTL_MS = 5 * 60_000;
let historyCache: { at: number; items: HistoryTx[] } | null = null;
async function loadHistory(): Promise<HistoryTx[]> {
  if (historyCache && Date.now() - historyCache.at < HISTORY_TTL_MS) return historyCache.items;
  const r = await api<{ items: HistoryTx[] }>(`/api/transactions?from=${daysAgo(todayJakarta(), 30)}&limit=500`);
  historyCache = { at: Date.now(), items: r.items };
  return r.items;
}

export const invalidateHistory = () => { historyCache = null; };

export default function TxSheet({
  open, editing, onClose, onSaved,
}: {
  open: boolean;
  editing: Transaction | null;
  onClose: () => void;
  onSaved: (occurredOn: string, opts?: SavedOpts) => void;
}) {
  const [cats, setCats] = useState<Category[]>([]);
  const [d, setD] = useState<Draft>(blank("expense"));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [archiving, setArchiving] = useState(false);
  const [history, setHistory] = useState<HistoryTx[]>([]);
  const [showAllCats, setShowAllCats] = useState(false);
  const amountRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setD(editing ? fromTx(editing) : blank("expense"));
    setError(null);
    setConfirmDelete(false);
    setDetail(null);
    setShowAllCats(false);
    loadHistory().then(setHistory).catch(() => undefined); // saran bersifat opsional: gagal = urutan default
    if (editing?.source === "scan") {
      api<Detail>(`/api/transactions/${editing.id}`).then(setDetail).catch(() => undefined);
    }
    api<{ categories: Category[] }>("/api/categories").then((r) => setCats(r.categories)).catch((e) => setError(e.message));
  }, [open, editing]);

  const options = useMemo(
    () => cats.filter((c) => c.kind === d.kind && (!c.archived || c.id === d.categoryId)),
    [cats, d.kind, d.categoryId],
  );

  const { shown, rest } = useMemo(
    () => splitCategories(rankCategories(options, history.filter((t) => t.kind === d.kind)), d.categoryId),
    [options, history, d.kind, d.categoryId],
  );
  const merchants = useMemo(() => merchantSuggestions(history, d.kind), [history, d.kind]);

  function setMerchant(merchant: string) {
    const known = d.categoryId ? null : lastCategoryForMerchant(history, d.kind, merchant);
    setD({ ...d, merchant, categoryId: known && options.some((c) => c.id === known) ? known : d.categoryId });
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    return save(false);
  }

  async function save(again: boolean) {
    const amount = parseAmount(d.amount);
    if (!amount) return setError("Isi nominal lebih dari 0.");
    const body = {
      kind: d.kind, amount, occurredOn: d.occurredOn,
      categoryId: d.categoryId || null, merchant: d.merchant || null, note: d.note || null,
    };
    setBusy(true);
    setError(null);
    try {
      if (editing) {
        await api(`/api/transactions/${editing.id}`, { method: "PATCH", body });
        historyCache = null;
        onSaved(d.occurredOn);
        return;
      }
      const { transaction } = await api<{ transaction: Transaction }>("/api/transactions", { body });
      historyCache = null;
      if (again) {
        // Sheet tetap terbuka: efek [open, editing] tidak jalan, jadi draf direset eksplisit.
        setD((prev) => resetForNext(prev));
        amountRef.current?.focus();
      }
      onSaved(d.occurredOn, { id: transaction.id, again });
    } catch (err) {
      setError(err instanceof ApiError && err.fields ? Object.values(err.fields).flat().join(" ") : (err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!editing) return;
    setBusy(true);
    try {
      await api(`/api/transactions/${editing.id}`, { method: "DELETE" });
      historyCache = null;
      onSaved(editing.occurredOn);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function retryArchive() {
    if (!editing) return;
    setArchiving(true);
    try {
      await api(`/api/transactions/${editing.id}/receipt/archive`, { body: {} });
      setDetail(await api<Detail>(`/api/transactions/${editing.id}`));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setArchiving(false);
    }
  }

  const amountValue = parseAmount(d.amount);

  return (
    <Sheet open={open} title={editing ? "Ubah transaksi" : "Catat transaksi"} onClose={onClose}>
      <form className="tx-sheet" onSubmit={submit} aria-label="Form transaksi">
        <div className="seg" role="radiogroup" aria-label="Jenis transaksi">
          {(["expense", "income"] as const).map((k) => (
            <button key={k} type="button" role="radio" aria-checked={d.kind === k} className={d.kind === k ? "on" : undefined}
              onClick={() => setD({ ...d, kind: k, categoryId: "" })}>
              {k === "expense" ? "Pengeluaran" : "Pemasukan"}
            </button>
          ))}
        </div>

        <label className={`amount-field ${d.kind}`}>
          <span className="sr-only">Nominal</span>
          <span className="amount-prefix" aria-hidden="true">Rp</span>
          <input
            name="amount" inputMode="numeric" placeholder="0" autoComplete="off" data-autofocus ref={amountRef}
            value={d.amount}
            onChange={(e) => {
              const n = parseAmount(e.target.value);
              setD({ ...d, amount: n === null ? "" : formatNum(n) });
            }}
          />
        </label>
        {d.kind === "expense" && (
          <div className="quick-amounts" role="group" aria-label="Tambah nominal cepat">
            {QUICK_AMOUNTS.map((n) => (
              <button key={n} type="button" className="quick-chip" onClick={() => setD({ ...d, amount: formatNum(addToAmount(amountValue, n)) })}>
                +{n / 1000} rb
              </button>
            ))}
          </div>
        )}
        {!amountValue && <p id="amount-hint" className="amount-hint">Ketik angka saja, titik ribuan otomatis.</p>}

        <fieldset className="cat-grid">
          <legend>Kategori</legend>
          {(showAllCats ? [...shown, ...rest] : shown).map((c) => (
            <button key={c.id} type="button" className={`cat-chip ${d.categoryId === c.id ? "on" : ""}`} aria-pressed={d.categoryId === c.id}
              onClick={() => setD({ ...d, categoryId: d.categoryId === c.id ? "" : c.id })}>
              <CatDot className="chip-dot" name={c.name} kind={c.kind} />{c.name}
            </button>
          ))}
          {rest.length > 0 && (
            <button type="button" className="cat-chip more" aria-expanded={showAllCats} onClick={() => setShowAllCats(!showAllCats)}>
              {showAllCats ? "Ringkas ‹" : `Lainnya (${rest.length}) ›`}
            </button>
          )}
        </fieldset>

        <div className="field-row">
          <label className="field">
            <span>Tanggal</span>
            <input name="occurredOn" type="date" value={d.occurredOn} onChange={(e) => setD({ ...d, occurredOn: e.target.value })} required />
          </label>
          <label className="field">
            <span>{d.kind === "expense" ? "Toko" : "Dari"}</span>
            <input name="merchant" value={d.merchant} maxLength={120} placeholder={d.kind === "expense" ? "Indomaret" : "Kantor"}
              list="merchant-suggestions" autoComplete="off" onChange={(e) => setMerchant(e.target.value)} />
            <datalist id="merchant-suggestions">{merchants.map((m) => <option key={m} value={m} />)}</datalist>
          </label>
        </div>
        <label className="field">
          <span>Catatan</span>
          <input name="note" value={d.note} maxLength={500} placeholder="Opsional" onChange={(e) => setD({ ...d, note: e.target.value })} />
        </label>

        {detail && (detail.items.length > 0 || detail.receipt) && (
          <details className="receipt-detail" open={detail.items.length <= 6}>
            <summary>Rincian nota{detail.items.length ? ` (${detail.items.length} item)` : ""}</summary>
            {detail.items.length > 0 && (
              <ul className="receipt-items">
                {detail.items.map((it, i) => (
                  <li key={i}>
                    <span className="grow">{it.name}</span>
                    <span className="muted num">{String(it.qty).replace(".", ",")}×{it.unitPrice !== null ? ` ${formatNum(it.unitPrice)}` : ""}</span>
                    <span className="num">{formatNum(it.total)}</span>
                  </li>
                ))}
              </ul>
            )}
            {detail.receipt && (
              <div className="receipt-links">
                <a className="btn ghost" href={detail.receipt.url} target="_blank" rel="noreferrer">
                  {detail.receipt.status === "archived" ? "Lihat nota di Drive" : "Lihat foto nota"}
                </a>
                {detail.receipt.status === "pending" && <span className="hint small">Sedang diarsip ke Drive…</span>}
                {detail.receipt.status === "failed" && (
                  <button type="button" className="text-btn" onClick={retryArchive} disabled={archiving}>
                    {archiving ? "Mengarsipkan…" : "Arsipkan ulang ke Drive"}
                  </button>
                )}
              </div>
            )}
          </details>
        )}

        {error && <p className="error" role="alert">{error}</p>}

        <div className="sheet-actions">
          {editing && (confirmDelete ? (
            <div className="confirm">
              <span>Hapus transaksi ini?</span>
              <button type="button" className="btn danger" onClick={remove} disabled={busy}>Hapus</button>
              <button type="button" className="text-btn" onClick={() => setConfirmDelete(false)}>Batal</button>
            </div>
          ) : (
            <button type="button" className="text-btn danger-text" onClick={() => setConfirmDelete(true)}>Hapus</button>
          ))}
          {!editing && (
            <button type="button" className="btn ghost wide" disabled={busy} onClick={() => save(true)}>Simpan &amp; tambah lagi</button>
          )}
          {!confirmDelete && (
            <button type="submit" className="btn primary wide" disabled={busy}>{editing ? "Simpan perubahan" : "Simpan"}</button>
          )}
        </div>
      </form>
    </Sheet>
  );
}
