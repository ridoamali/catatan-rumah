import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { categoryEmoji, categoryTint } from "../web/categoryEmoji.js";

describe("categoryEmoji", () => {
  it("WFC dan Jajan punya emoji sendiri (tanpa peduli huruf besar/spasi)", () => {
    assert.equal(categoryEmoji("WFC"), "💻");
    assert.equal(categoryEmoji("  Jajan "), "☕");
  });
  it("emoji lama tetap", () => {
    assert.equal(categoryEmoji("Belanja Dapur"), "🛒");
    assert.equal(categoryEmoji("Lain-lain"), "📦");
    assert.equal(categoryEmoji("Lain-lain", "income"), "✨");
    assert.equal(categoryEmoji(null), "🧾");
    assert.equal(categoryEmoji("Kategori Baru"), "🏷️");
  });
});

describe("categoryTint", () => {
  it("selalu 1..6 dan stabil untuk nama yang sama", () => {
    for (const n of ["WFC", "Jajan", "Gaji", "", null, undefined, "Kategori 😀"]) {
      const t = categoryTint(n);
      assert.ok(Number.isInteger(t) && t >= 1 && t <= 6, `${n} -> ${t}`);
      assert.equal(categoryTint(n), t);
    }
  });
  it("tidak peduli huruf besar dan spasi tepi", () => {
    assert.equal(categoryTint(" JAJAN "), categoryTint("jajan"));
  });
  it("memakai lebih dari satu tint", () => {
    const names = ["Belanja Dapur", "Makan di Luar", "Transportasi", "Listrik & Air", "Kesehatan", "Hiburan", "Cicilan", "WFC", "Jajan"];
    assert.ok(new Set(names.map(categoryTint)).size >= 3);
  });
});
