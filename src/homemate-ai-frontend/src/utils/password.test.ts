// FR-02 / TC-ACC-03: new password rules on the set-password screen.
import { describe, expect, it } from "vitest";
import { PASSWORD_MIN_LENGTH, validateNewPassword } from "./password";

describe("validateNewPassword", () => {
  it("accepts a password of at least 8 characters entered twice (TC-ACC-03 New@12345)", () => {
    expect(validateNewPassword("New@12345", "New@12345")).toBeNull();
    expect(validateNewPassword("x".repeat(PASSWORD_MIN_LENGTH), "x".repeat(PASSWORD_MIN_LENGTH))).toBeNull();
  });

  it("rejects a password shorter than 8 characters", () => {
    expect(validateNewPassword("Abc@123", "Abc@123")).toMatch(/at least 8/);
    expect(validateNewPassword("", "")).toMatch(/at least 8/);
  });

  it("rejects two different passwords", () => {
    expect(validateNewPassword("New@12345", "New@12346")).toMatch(/do not match/);
  });
});
