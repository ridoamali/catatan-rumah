// Emoji per kategori (dicocokkan dari nama; kategori buatan sendiri memakai label default).
// Tanpa JSX/React supaya bisa diuji di Node.
const EMOJI: Record<string, string> = {
  "belanja dapur": "🛒",
  "makan di luar": "🍜",
  transportasi: "🛵",
  "listrik & air": "💡",
  "internet & pulsa": "📶",
  kesehatan: "💊",
  pendidikan: "🎓",
  "kebutuhan rumah": "🏠",
  hiburan: "🎬",
  cicilan: "💳",
  gaji: "💼",
  "usaha / freelance": "💻",
  wfc: "💻",
  jajan: "☕",
};
export function categoryEmoji(name: string | null | undefined, kind: "expense" | "income" = "expense") {
  if (!name) return kind === "income" ? "✨" : "🧾";
  const key = name.trim().toLowerCase();
  if (key === "lain-lain") return kind === "income" ? "✨" : "📦";
  return EMOJI[key] ?? "🏷️";
}

// Tint ikon 1..6 (--tint-1..6 di styles.css), dari hash stabil nama kategori, bukan urutan,
// supaya warna tidak berpindah saat daftar diurutkan ulang.
export function categoryTint(name: string | null | undefined): number {
  let h = 5381;
  for (const ch of (name ?? "").trim().toLowerCase()) h = (Math.imul(h, 33) + ch.codePointAt(0)!) >>> 0;
  return (h % 6) + 1;
}
