import { describe, it, expect } from "vitest";
import express from "express";
import request from "supertest";
import jwt from "jsonwebtoken";

import { authenticate } from "../../src/middlewares/auth.middleware";
import { authorize } from "../../src/middlewares/authorize.middleware";

describe("Role-based authorization", () => {
  const testSecret = "event-booking-test-secret-at-least-32-characters";

  const userId = "507f1f77bcf86cd799439011";

  function createToken(role: "user" | "admin") {
    return jwt.sign({ role }, testSecret, {
      subject: userId,
      expiresIn: "1h",
      algorithm: "HS256",
    });
  }

  const app = express();

  app.get(
    "/admin",
    authenticate(testSecret),
    authorize("admin"),
    (_req, res) => {
      res.status(200).json({
        message: "Access granted",
      });
    },
  );

  app.get(
    "/shared",
    authenticate(testSecret),
    authorize("user", "admin"),
    (_req, res) => {
      res.status(200).json({
        message: "Access granted",
      });
    },
  );

  app.get("/without-authentication", authorize("admin"), (_req, res) => {
    res.status(200).json({
      message: "Access granted",
    });
  });

  it("allows administrators to access admin routes", async () => {
    const response = await request(app)
      .get("/admin")
      .set("Authorization", `Bearer ${createToken("admin")}`);

    expect(response.status).toBe(200);
  });

  it("rejects regular users from accessing admin routes", async () => {
    const response = await request(app)
      .get("/admin")
      .set("Authorization", `Bearer ${createToken("user")}`);

    expect(response.status).toBe(403);
    expect(response.body.message).toBe("Access forbidden");
  });

  it("rejects unauthenticated requests", async () => {
    const response = await request(app).get("/admin");

    expect(response.status).toBe(401);
  });

  it.each(["user", "admin"] as const)(
    "allows the %s role to access shared routes",
    async (role) => {
      const response = await request(app)
        .get("/shared")
        .set("Authorization", `Bearer ${createToken(role)}`);

      expect(response.status).toBe(200);
    },
  );

  it("rejects access when authentication context is missing", async () => {
    const response = await request(app).get("/without-authentication");

    expect(response.status).toBe(401);
  });
});
