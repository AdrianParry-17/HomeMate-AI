// Decides the reply language on the server instead of asking the model to
// guess it (the model sometimes answered English questions in Vietnamese).
const VIETNAMESE_CHARS = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

// Many people type Vietnamese without accents ("tien cong tho bao nhieu").
// These words are common in such questions and rare in English ones.
const UNACCENTED_WORDS = [
  "bao nhieu",
  "khong",
  "chua",
  "duoc",
  "cua",
  "toi",
  "minh",
  "nha",
  "tien",
  "cong",
  "tho",
  "thang",
  "ngay",
  "giai doan",
  "ngan sach",
  "chi phi",
  "vat lieu",
  "con lai",
  "da chi",
  "bao gio",
  "the nao",
  "nhu nao",
  "hom nay",
  "tuan",
];
const UNACCENTED = new RegExp(`\\b(?:${UNACCENTED_WORDS.join("|")})\\b`, "gi");

export type ReplyLanguage = "Vietnamese" | "English";

export function detectLanguage(text: string): ReplyLanguage {
  if (VIETNAMESE_CHARS.test(text)) return "Vietnamese";
  // Two or more different unaccented Vietnamese words: treat as Vietnamese.
  const hits = new Set((text.match(UNACCENTED) ?? []).map((w) => w.toLowerCase()));
  return hits.size >= 2 ? "Vietnamese" : "English";
}
