import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";
import { MongoMemoryReplSet } from "mongodb-memory-server";

import { createApp } from "../../src/app";
import { connectDatabase, disconnectDatabase } from "../../src/config/database";

describe("User login", () => {
  const testSecret = "event-booking-test-secret-at-least-32-characters";

  const validUser = {
    name: "Test User",
    email: "login@example.com",
    password: "Password123!",
  };

  let app: ReturnType<typeof createApp>;
  let replicaSet: MongoMemoryReplSet | undefined;
  let userId: string;

  beforeAll(async () => {
    vi.stubEnv("JWT_SECRET", testSecret);

    replicaSet = await MongoMemoryReplSet.create({
      replSet: {
        count: 1,
        storageEngine: "wiredTiger",
      },
    });

    await connectDatabase(replicaSet.getUri("event_booking_login_test"));

    app = createApp();

    const response = await request(app)
      .post("/api/auth/register")
      .send(validUser);

    expect(response.status).toBe(201);

    userId = response.body.user.id;
  });

  afterAll(async () => {
    try {
      await disconnectDatabase();
    } finally {
      try {
        await replicaSet?.stop();
      } finally {
        vi.unstubAllEnvs();
      }
    }
  });

  it("logs in a user with valid credentials", async () => {
    const response = await request(app).post("/api/auth/login").send({
      email: validUser.email,
      password: validUser.password,
    });

    expect(response.status).toBe(200);

    expect(response.body.user).toMatchObject({
      id: userId,
      name: validUser.name,
      email: validUser.email,
      role: "user",
    });

    expect(response.body.user).not.toHaveProperty("password");
    expect(typeof response.body.token).toBe("string");
  });

  it("returns a valid signed JWT token", async () => {
    const response = await request(app).post("/api/auth/login").send({
      email: validUser.email,
      password: validUser.password,
    });

    expect(response.status).toBe(200);

    const payload = jwt.verify(response.body.token, testSecret, {
      algorithms: ["HS256"],
    });

    expect(payload).toMatchObject({
      sub: userId,
      role: "user",
    });

    if (
      typeof payload === "string" ||
      typeof payload.exp !== "number" ||
      typeof payload.iat !== "number"
    ) {
      throw new Error("Invalid token payload");
    }

    expect(payload.exp - payload.iat).toBe(3600);
  });

  it("rejects an incorrect password", async () => {
    const response = await request(app).post("/api/auth/login").send({
      email: validUser.email,
      password: "WrongPassword123!",
    });

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid email or password");
    expect(response.body).not.toHaveProperty("token");
  });

  it("rejects an unregistered email", async () => {
    const response = await request(app).post("/api/auth/login").send({
      email: "unknown@example.com",
      password: validUser.password,
    });

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid email or password");
    expect(response.body).not.toHaveProperty("token");
  });

  it("rejects an invalid email format", async () => {
    const response = await request(app).post("/api/auth/login").send({
      email: "invalid-email",
      password: validUser.password,
    });

    expect(response.status).toBe(400);
  });

  it.each(["email", "password"] as const)(
    "rejects login without %s",
    async (field) => {
      const payload: Partial<{
        email: string;
        password: string;
      }> = {
        email: validUser.email,
        password: validUser.password,
      };

      delete payload[field];

      const response = await request(app).post("/api/auth/login").send(payload);

      expect(response.status).toBe(400);
    },
  );

  it("rejects an empty password", async () => {
    const response = await request(app).post("/api/auth/login").send({
      email: validUser.email,
      password: "",
    });

    expect(response.status).toBe(400);
  });

  it("rejects passwords exceeding the bcrypt byte limit", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .send({
        email: validUser.email,
        password: "a".repeat(73),
      });

    expect(response.status).toBe(400);
  });

  it("normalizes email addresses during login", async () => {
    const response = await request(app).post("/api/auth/login").send({
      email: "  LOGIN@EXAMPLE.COM  ",
      password: validUser.password,
    });

    expect(response.status).toBe(200);
    expect(response.body.user.email).toBe(validUser.email);
  });
});
