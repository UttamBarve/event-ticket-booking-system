import { describe, it, expect } from "vitest";
import express from "express";
import request from "supertest";
import jwt from "jsonwebtoken";

import { authenticate } from "../../src/middlewares/auth.middleware";

describe("JWT authentication middleware", () => {
  const testSecret = "event-booking-test-secret-at-least-32-characters";

  const userId = "507f1f77bcf86cd799439011";

  function createProtectedApp(secret = testSecret) {
    const app = express();

    app.get("/protected", authenticate(secret), (req, res) => {
      res.status(200).json({
        auth: req.auth,
      });
    });

    return app;
  }

  function createToken(role = "user", subject = userId) {
    return jwt.sign({ role }, testSecret, {
      subject,
      expiresIn: "1h",
      algorithm: "HS256",
    });
  }

  const app = createProtectedApp();

  it("allows a user with a valid JWT", async () => {
    const token = createToken();

    const response = await request(app)
      .get("/protected")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);

    expect(response.body.auth).toEqual({
      userId,
      role: "user",
    });
  });

  it("allows an administrator with a valid JWT", async () => {
    const token = createToken("admin");

    const response = await request(app)
      .get("/protected")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);

    expect(response.body.auth).toEqual({
      userId,
      role: "admin",
    });
  });

  it("rejects requests without an authorization header", async () => {
    const response = await request(app).get("/protected");

    expect(response.status).toBe(401);
  });

  it("rejects an invalid authorization scheme", async () => {
    const token = createToken();

    const response = await request(app)
      .get("/protected")
      .set("Authorization", `Basic ${token}`);

    expect(response.status).toBe(401);
  });

  it("rejects a malformed JWT", async () => {
    const response = await request(app)
      .get("/protected")
      .set("Authorization", "Bearer invalid-token");

    expect(response.status).toBe(401);
  });

  it("rejects a JWT signed with a different secret", async () => {
    const token = jwt.sign(
      { role: "user" },
      "another-invalid-secret-for-testing",
      {
        subject: userId,
        expiresIn: "1h",
        algorithm: "HS256",
      },
    );

    const response = await request(app)
      .get("/protected")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(401);
  });

  it("rejects an expired JWT", async () => {
    const token = jwt.sign({ role: "user" }, testSecret, {
      subject: userId,
      expiresIn: -1,
      algorithm: "HS256",
    });

    const response = await request(app)
      .get("/protected")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(401);
  });

  it("rejects an unsupported signing algorithm", async () => {
    const token = jwt.sign({ role: "user" }, testSecret, {
      subject: userId,
      expiresIn: "1h",
      algorithm: "HS384",
    });

    const response = await request(app)
      .get("/protected")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(401);
  });

  it("rejects a JWT containing an invalid user ID", async () => {
    const token = createToken("user", "invalid-user-id");

    const response = await request(app)
      .get("/protected")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(401);
  });

  it("rejects a JWT containing an invalid role", async () => {
    const token = createToken("superadmin");

    const response = await request(app)
      .get("/protected")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(401);
  });

  it("rejects a JWT without an expiration time", async () => {
    const token = jwt.sign({ role: "user" }, testSecret, {
      subject: userId,
      algorithm: "HS256",
    });

    const response = await request(app)
      .get("/protected")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(401);
  });

  it("returns a server error when JWT configuration is missing", async () => {
    const unconfiguredApp = createProtectedApp("");

    const response = await request(unconfiguredApp)
      .get("/protected")
      .set("Authorization", `Bearer ${createToken()}`);

    expect(response.status).toBe(500);
  });
});
