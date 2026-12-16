import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { daysInMonth, monthPhase, perHari, remaining, sisaBulan, urutMeter, usageTone } from "../web/homeMath.js";

describe("sisaBulan", () => {
  it("memakai anggaran bila ada", () => {
    assert.deepEqual(sisaBulan({ budgetTotal: 5_000_000, income: 9_000_000, expense: 2_000_000 }), { sisa: 3_000_000, base: 5_000_000, basis: "anggaran" });
  });
  it("jatuh ke pemasukan tanpa anggaran", () => {
    assert.deepEqual(sisaBulan({ budgetTotal: 0, income: 4_000_000, expense: 1_000_000 }), { sisa: 3_000_000, base: 4_000_000, basis: "pemasukan" });
  });
  it("null tanpa anggaran dan pemasukan", () => {
    assert.equal(sisaBulan({ budgetTotal: 0, income: 0, expense: 500_000 }), null);
  });
  it("sisa negatif bila lewat anggaran", () => {
    assert.equal(sisaBulan({ budgetTotal: 1_000_000, income: 0, expense: 1_250_000 })?.sisa, -250_000);
  });
});

describe("perHari", () => {
  it("bulan berjalan: hari ini ikut dihitung", () => {
    // Des 2026 punya 31 hari; tgl 16 → 16 hari tersisa.
    assert.deepEqual(perHari("2026-12", "2026-12-16", 1_600_000), { hariTersisa: 16, perHari: 100_000 });
  });
  it("hari terakhir bulan: hariTersisa 1", () => {
    assert.deepEqual(perHari("2026-12", "2026-12-31", 75_000), { hariTersisa: 1, perHari: 75_000 });
    assert.deepEqual(perHari("2028-02", "2028-02-29", 10), { hariTersisa: 1, perHari: 10 });
  });
  it("hari pertama bulan: seluruh hari", () => {
    assert.equal(perHari("2026-12", "2026-12-01", 3_100_000)?.hariTersisa, 31);
  });
  it("dibulatkan ke bawah", () => {
    assert.equal(perHari("2026-12", "2026-12-16", 100)?.perHari, 6);
  });
  it("bulan lalu dan bulan depan: null", () => {
    assert.equal(perHari("2026-11", "2026-12-16", 1_000_000), null);
    assert.equal(perHari("2027-01", "2026-12-16", 1_000_000), null);
  });
  it("sisa negatif: null; sisa nol tetap valid", () => {
    assert.equal(perHari("2026-12", "2026-12-16", -1), null);
    assert.deepEqual(perHari("2026-12", "2026-12-16", 0), { hariTersisa: 16, perHari: 0 });
  });
});

describe("monthPhase & daysInMonth", () => {
  it("past/current/future, lintas tahun", () => {
    assert.equal(monthPhase("2026-11", "2026-12-16"), "past");
    assert.equal(monthPhase("2026-12", "2026-12-16"), "current");
    assert.equal(monthPhase("2027-01", "2026-12-16"), "future");
    assert.equal(monthPhase("2025-12", "2026-01-01"), "past");
  });
  it("jumlah hari", () => {
    assert.equal(daysInMonth("2026-12"), 31);
    assert.equal(daysInMonth("2026-02"), 28);
    assert.equal(daysInMonth("2028-02"), 29);
  });
});

describe("usageTone & remaining", () => {
  it("ambang 80% (termasuk) dan 100% (lewat hanya bila >)", () => {
    assert.equal(usageTone(79, 100), "ok");
    assert.equal(usageTone(80, 100), "warn");
    assert.equal(usageTone(100, 100), "warn");
    assert.equal(usageTone(101, 100), "neg");
    assert.equal(usageTone(5, 0), "ok");
  });
  it("remaining positif = sisa, negatif = lewat", () => {
    assert.equal(remaining(100, 30), 70);
    assert.equal(remaining(100, 130), -30);
  });
});

describe("urutMeter", () => {
  const c = (categoryId: string, name: string, spent: number, budget: number) => ({ categoryId, name, spent, budget });
  it("urut pemakaian menurun", () => {
    const out = urutMeter([c("a", "A", 10, 100), c("b", "B", 90, 100), c("c", "C", 120, 100)]);
    assert.deepEqual(out.map((x) => x.categoryId), ["c", "b", "a"]);
  });
  it("rasio sama stabil menurut nama, apa pun urutan masukan", () => {
    const x = [c("1", "Transportasi", 50, 100), c("2", "Makan di Luar", 100, 200), c("3", "Jajan", 1, 3), c("4", "Belanja", 2, 6)];
    const names = urutMeter(x).map((i) => i.name);
    assert.deepEqual(names, ["Makan di Luar", "Transportasi", "Belanja", "Jajan"]);
    assert.deepEqual(urutMeter([...x].reverse()).map((i) => i.name), names);
  });
  it("anggaran 0 dikeluarkan dan masukan tidak diubah", () => {
    const x = [c("a", "A", 500, 0), c("b", "B", 1, 10)];
    assert.deepEqual(urutMeter(x).map((i) => i.categoryId), ["b"]);
    assert.equal(x.length, 2);
  });
});
