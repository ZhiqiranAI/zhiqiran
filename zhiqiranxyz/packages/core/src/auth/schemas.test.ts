import { describe, expect, it } from "vitest";

import {
  hasStrongPasswordComplexity,
  registerInputSchema,
  smsSendCodeInputSchema,
} from "../index";

describe("auth schemas", () => {
  it("accepts strong passwords and rejects weak passwords", () => {
    expect(hasStrongPasswordComplexity("Password123!")).toBe(true);
    expect(hasStrongPasswordComplexity("12345678")).toBe(false);

    expect(() =>
      registerInputSchema.parse({
        phone: "13800000000",
        password: "12345678",
        smsCode: "123456",
      }),
    ).toThrow(/密码需为 8 到 32 位/);
  });

  it("normalizes sms scene values through the shared enum", () => {
    expect(
      smsSendCodeInputSchema.parse({
        phone: "13800000000",
      }).scene,
    ).toBe("register");
  });
});
