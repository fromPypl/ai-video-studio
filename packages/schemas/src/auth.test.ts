import { describe, expect, it } from "vitest";
import { loginSchema, signupSchema } from "./auth";

describe("signupSchema", () => {
  it("accepts a valid email + password", () => {
    expect(signupSchema.safeParse({ email: "user@example.com", password: "password123" }).success).toBe(
      true,
    );
  });

  it("rejects an invalid email", () => {
    expect(
      signupSchema.safeParse({ email: "not-an-email", password: "password123" }).success,
    ).toBe(false);
  });

  it("rejects a password shorter than 8 characters", () => {
    expect(signupSchema.safeParse({ email: "user@example.com", password: "short" }).success).toBe(
      false,
    );
  });
});

describe("loginSchema", () => {
  it("rejects an empty password", () => {
    expect(loginSchema.safeParse({ email: "user@example.com", password: "" }).success).toBe(false);
  });
});
