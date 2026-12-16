import { assertEquals } from "@std/assert";
import { detectLanguage } from "./language.ts";

Deno.test("detects the reply language from the question", () => {
  assertEquals(detectLanguage("Tháng này tiền công thợ bao nhiêu?"), "Vietnamese");
  assertEquals(detectLanguage("tien cong tho thang nay bao nhieu"), "Vietnamese"); // no accents
  assertEquals(detectLanguage("ngan sach con lai la bao nhieu"), "Vietnamese");
  assertEquals(detectLanguage("Which stage is behind schedule?"), "English");
  assertEquals(detectLanguage("How much did I spend on cement this month?"), "English");
  assertEquals(detectLanguage("Is my Labour budget under control?"), "English");
  assertEquals(detectLanguage(""), "English");
});
