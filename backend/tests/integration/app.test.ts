import { describe, it, expect } from "vitest";
import request from "supertest";
import { createApp } from "../../src/app";

describe("Express application", () => {
  const app = createApp();

  it("returns 404 for an unknown route", async () => {
    const response = await request(app).get("/unknown-route");

    expect(response.status).toBe(404);
  });

  it("does not expose the Express framework header", async () => {
    const response = await request(app).get("/unknown-route");

    expect(response.headers["x-powered-by"]).toBeUndefined();
  });
});
