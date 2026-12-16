import { assertEquals, assertStringIncludes } from "@std/assert";
import { EMAIL_PLACEHOLDER, PHONE_PLACEHOLDER, PiiSanitizer } from "./PiiSanitizer.ts";
import { PII_NOTE } from "./test_fixtures.ts";

const s = new PiiSanitizer();

Deno.test("removes the phone number and e-mail from the seeded expense note (ADR-006)", () => {
  const out = s.sanitize(PII_NOTE);
  assertEquals(out, `call ${PHONE_PLACEHOLDER} or ${EMAIL_PLACEHOLDER}`);
});

Deno.test("removes Vietnamese phone formats", () => {
  for (const phone of ["0912345678", "0912 345 678", "0912.345.678", "+84 912 345 678", "84912345678"]) {
    assertEquals(s.sanitize(`Gọi ${phone} nhé`), `Gọi ${PHONE_PLACEHOLDER} nhé`, phone);
  }
});

Deno.test("keeps amounts, dates and worker aliases", () => {
  const text = "Spent 412500000 VND on 2026-12-15 for Worker_01 (Mason)";
  assertEquals(s.sanitize(text), text);
});

Deno.test("sanitizeDeep cleans nested strings and keeps numbers", () => {
  const out = s.sanitizeDeep({ a: [{ note: "mail me: a.b@c.vn", amount: 912345678 }], n: null });
  assertStringIncludes(out.a[0].note, EMAIL_PLACEHOLDER);
  assertEquals(out.a[0].amount, 912345678);
  assertEquals(out.n, null);
});
