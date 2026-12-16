import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../web/styles.css", import.meta.url), "utf8");

// Token hex dibaca dari blok :root (terang) dan blok prefers-color-scheme: dark.
const darkAt = css.indexOf("prefers-color-scheme: dark");
assert.ok(darkAt > 0, "dark block not found");
function tokens(block: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of block.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{6})\s*;/gi)) out[m[1]!] = m[2]!.toLowerCase();
  return out;
}
const light = tokens(css.slice(0, darkAt));
const dark = { ...light, ...tokens(css.slice(darkAt, css.indexOf("* { box-sizing", darkAt))) };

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

for (const [name, set] of [["light", light], ["dark", dark]] as const) {
  for (const [fg, bg, min] of pairs) {
    test(`kontras ${name}: ${fg} di atas ${bg} >= ${min}`, () => {
      assert.ok(set[fg] && set[bg], `token ${fg}/${bg} missing`);
      const r = ratio(set[fg]!, set[bg]!);
      assert.ok(r >= min, `${set[fg]} / ${set[bg]} = ${r.toFixed(2)}`);
    });
  }
}
