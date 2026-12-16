import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../web/styles.css", import.meta.url), "utf8");

// Token hex dibaca dari blok :root. Aplikasi hanya mode terang.
assert.ok(!css.includes("@media (prefers-color-scheme"), "dark mode intentionally off");
const light: Record<string, string> = {};
for (const m of css.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{6})\s*;/gi)) light[m[1]!] = m[2]!.toLowerCase();

function lum(hex: string): number {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
}
function ratio(a: string, b: string): number {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
}

// [foreground, background, minimum]: 4.5 teks, 3 elemen UI.
const pairs: [string, string, number][] = [
  ["ink", "surface", 4.5], ["ink", "bg", 4.5],
  ["ink-2", "surface", 4.5],
  ["muted", "surface", 4.5], ["muted", "bg", 4.5], ["muted", "fill", 4.5],
  ["accent-text", "accent-soft", 4.5], ["accent-text", "bg", 4.5],
  ["accent-ink", "accent", 4.5],
  ["pos", "surface", 4.5], ["on-pos", "pos", 4.5],
  ["neg", "surface", 4.5], ["neg-ink", "neg", 4.5],
  ["warn-text", "surface", 4.5], ["warn-ink", "warn", 4.5],
  ["accent", "surface", 3],
];

for (const [fg, bg, min] of pairs) {
  test(`kontras: ${fg} di atas ${bg} >= ${min}`, () => {
    assert.ok(light[fg] && light[bg], `token ${fg}/${bg} missing`);
    const r = ratio(light[fg]!, light[bg]!);
    assert.ok(r >= min, `${light[fg]} / ${light[bg]} = ${r.toFixed(2)}`);
  });
}
