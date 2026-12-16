import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { planAfterSave, resetForNext } from "../web/tambahLagi.js";

const draft = { kind: "income" as const, amount: "12.000", occurredOn: "2026-11-30", categoryId: "c1", merchant: "Kantor", note: "gaji" };

describe("resetForNext", () => {
  it("kosongkan nominal, toko, catatan, kategori; pertahankan jenis dan tanggal", () => {
    assert.deepEqual(resetForNext(draft), { kind: "income", amount: "", occurredOn: "2026-11-30", categoryId: "", merchant: "", note: "" });
  });
  it("tidak mengubah input", () => {
    resetForNext(draft);
    assert.equal(draft.amount, "12.000");
  });
});

describe("planAfterSave", () => {
  it("simpan biasa: tutup sheet, pindah bulan, tawarkan urungkan", () => {
    assert.deepEqual(planAfterSave("2026-11-30", { id: "t1" }), { month: "2026-11", closeSheet: true, undoId: "t1" });
  });
  it("tambah lagi: sheet tetap terbuka, bulan tetap mengikuti tanggal", () => {
    assert.deepEqual(planAfterSave("2026-12-02", { id: "t2", again: true }), { month: "2026-12", closeSheet: false, undoId: "t2" });
  });
  it("ubah/hapus tanpa id: tanpa urungkan", () => {
    assert.deepEqual(planAfterSave("2026-12-02"), { month: "2026-12", closeSheet: true, undoId: null });
  });
});
