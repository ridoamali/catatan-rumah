import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { rataBulanLengkap } from "../web/reportMath.js";

const row = (month: string, expense: number) => ({ month, expense, income: 0 });

describe("rataBulanLengkap", () => {
  it("mengecualikan bulan berjalan bila rentang ≥ 2 bulan", () => {
    const r = rataBulanLengkap([row("2026-10", 3_000_000), row("2026-11", 5_000_000), row("2026-12", 100_000)], "2026-12");
    assert.deepEqual(r, { avg: 4_000_000, bulan: 2, lengkap: true, berjalan: true });
  });
  it("hanya bulan berjalan → dipakai apa adanya, ditandai belum lengkap", () => {
    const r = rataBulanLengkap([row("2026-12", 900_000)], "2026-12");
    assert.deepEqual(r, { avg: 900_000, bulan: 1, lengkap: false, berjalan: true });
  });
  it("tanpa bulan berjalan di rentang → semua bulan dipakai", () => {
    const r = rataBulanLengkap([row("2026-09", 1_000_000), row("2026-10", 2_000_000)], "2026-12");
    assert.deepEqual(r, { avg: 1_500_000, bulan: 2, lengkap: true, berjalan: false });
  });
  it("bulan kosong lengkap tetap dihitung; hasil dibulatkan", () => {
    const r = rataBulanLengkap([row("2026-10", 0), row("2026-11", 1), row("2026-12", 9)], "2026-12");
    assert.equal(r.avg, 1); // 0,5 → 1
    assert.equal(r.bulan, 2);
  });
  it("data kosong → 0", () => {
    assert.equal(rataBulanLengkap([], "2026-12").avg, 0);
  });
});
