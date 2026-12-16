import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { addToAmount, daysAgo, lastCategoryForMerchant, merchantSuggestions, rankCategories, splitCategories } from "../web/suggest.js";

const cats = ["a", "b", "c", "d", "e", "f", "g"].map((id) => ({ id }));
const tx = (categoryId: string | null, merchant: string | null = null, kind: "expense" | "income" = "expense") =>
  ({ kind, categoryId, merchant, occurredOn: "2026-12-01" });

describe("rankCategories", () => {
  it("tanpa riwayat: urutan asal", () => {
    assert.deepEqual(rankCategories(cats, []).map((c) => c.id), ["a", "b", "c", "d", "e", "f", "g"]);
  });
  it("urut frekuensi, seri tetap urutan asal, tanpa riwayat di belakang", () => {
    const out = rankCategories(cats, [tx("e"), tx("e"), tx("c"), tx("g"), tx("c"), tx("e"), tx(null)]);
    assert.deepEqual(out.map((c) => c.id), ["e", "c", "g", "a", "b", "d", "f"]);
  });
  it("kategori tak dikenal diabaikan dan input tidak diubah", () => {
    const before = cats.map((c) => c.id).join();
    rankCategories(cats, [tx("zzz")]);
    assert.equal(cats.map((c) => c.id).join(), before);
  });
});

describe("splitCategories", () => {
  it("5 teratas + sisa", () => {
    const { shown, rest } = splitCategories(cats, "");
    assert.equal(shown.length, 5);
    assert.deepEqual(rest.map((c) => c.id), ["f", "g"]);
  });
  it("kategori terpilih di sisa tetap terlihat", () => {
    const { shown, rest } = splitCategories(cats, "g");
    assert.deepEqual(shown.map((c) => c.id), ["a", "b", "c", "d", "e", "g"]);
    assert.deepEqual(rest.map((c) => c.id), ["f"]);
  });
  it("sedikit kategori: sisa kosong", () => {
    assert.equal(splitCategories(cats.slice(0, 3), "").rest.length, 0);
  });
});

describe("merchantSuggestions & lastCategoryForMerchant", () => {
  const txs = [tx("c1", "Indomaret"), tx("c2", "Warung Bu Sri"), tx("c3", "indomaret"), tx("c9", "Kantor", "income"), tx(null, "  "), tx("c4", null)];
  it("unik tanpa peduli huruf, terbanyak dulu, per jenis", () => {
    assert.deepEqual(merchantSuggestions(txs, "expense"), ["Indomaret", "Warung Bu Sri"]);
    assert.deepEqual(merchantSuggestions(txs, "income"), ["Kantor"]);
  });
  it("kategori terakhir = transaksi terbaru (pertama dalam daftar)", () => {
    assert.equal(lastCategoryForMerchant(txs, "expense", " INDOMARET "), "c1");
    assert.equal(lastCategoryForMerchant(txs, "expense", "Kantor"), null);
    assert.equal(lastCategoryForMerchant(txs, "income", "Kantor"), "c9");
    assert.equal(lastCategoryForMerchant(txs, "expense", ""), null);
  });
  it("toko tanpa kategori dilewati ke transaksi berikutnya", () => {
    assert.equal(lastCategoryForMerchant([tx(null, "X"), tx("c5", "X")], "expense", "x"), "c5");
  });
});

describe("addToAmount & daysAgo", () => {
  it("menambah ke nominal sekarang, kosong dianggap 0, ada batas atas", () => {
    assert.equal(addToAmount(null, 10_000), 10_000);
    assert.equal(addToAmount(15_000, 50_000), 65_000);
    assert.equal(addToAmount(1_000_000_000_000, 50_000), 1_000_000_000_000);
  });
  it("daysAgo lintas bulan dan tahun", () => {
    assert.equal(daysAgo("2026-12-16", 30), "2026-11-16");
    assert.equal(daysAgo("2026-01-10", 30), "2025-12-11");
    assert.equal(daysAgo("2024-03-01", 1), "2024-02-29");
  });
});
