import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

import { loadEnv } from "../../src/config/env";

describe("Environment configuration", () => {
  beforeEach(() => {
    vi.stubEnv("MONGODB_URI", "mongodb://localhost:27017/test");

    vi.stubEnv("JWT_SECRET", "a".repeat(32));
    vi.stubEnv("PORT", undefined);
    vi.stubEnv("NODE_ENV", undefined);
    vi.stubEnv("CLIENT_ORIGIN", undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("provides default configuration values", () => {
    const env = loadEnv();

    expect(env.PORT).toBe(5000);
    expect(env.NODE_ENV).toBe("development");

    expect(env.CLIENT_ORIGIN).toBe("http://localhost:5173");
  });

  it("accepts valid custom configuration", () => {
    vi.stubEnv("PORT", "8000");
    vi.stubEnv("NODE_ENV", "production");

    vi.stubEnv("CLIENT_ORIGIN", "https://example.com");

    const env = loadEnv();

    expect(env.PORT).toBe(8000);
    expect(env.NODE_ENV).toBe("production");

    expect(env.CLIENT_ORIGIN).toBe("https://example.com");
  });

  it("rejects a missing MongoDB URI", () => {
    vi.stubEnv("MONGODB_URI", undefined);

    expect(() => loadEnv()).toThrow("MONGODB_URI");
  });

  it("rejects an insecure JWT secret", () => {
    vi.stubEnv("JWT_SECRET", "short");

    expect(() => loadEnv()).toThrow("JWT_SECRET");
  });

  it.each(["0", "-1", "65536", "invalid"])(
    "rejects invalid port %s",
    (port) => {
      vi.stubEnv("PORT", port);

      expect(() => loadEnv()).toThrow("PORT");
    },
  );

  it("rejects an unsupported environment", () => {
    vi.stubEnv("NODE_ENV", "invalid");

    expect(() => loadEnv()).toThrow("NODE_ENV");
  });

  it("rejects an invalid client origin", () => {
    vi.stubEnv("CLIENT_ORIGIN", "invalid-url");

    expect(() => loadEnv()).toThrow("CLIENT_ORIGIN");
  });

  it("does not expose secret values in configuration errors", () => {
    vi.stubEnv("JWT_SECRET", "private-secret");

    expect(() => loadEnv()).toThrow("JWT_SECRET");

    expect(() => loadEnv()).not.toThrow("private-secret");
  });
});
