import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import request from "supertest";
import mongoose from "mongoose";
import bcrypt from "bcrypt";
import { MongoMemoryReplSet } from "mongodb-memory-server";

import { createApp } from "../../src/app";
import { connectDatabase, disconnectDatabase } from "../../src/config/database";

describe("User registration", () => {
  const app = createApp();

  let replicaSet: MongoMemoryReplSet | undefined;

  const validUser = {
    name: "Test User",
    email: "test@example.com",
    password: "Password123!",
  };

  beforeAll(async () => {
    replicaSet = await MongoMemoryReplSet.create({
      replSet: {
        count: 1,
        storageEngine: "wiredTiger",
      },
    });

    await connectDatabase(replicaSet.getUri("event_booking_auth_test"));
  });

  beforeEach(async () => {
    await mongoose.connection.collection("users").deleteMany({});
  });

  afterAll(async () => {
    try {
      await disconnectDatabase();
    } finally {
      await replicaSet?.stop();
    }
  });

  it("registers a user with valid credentials", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send(validUser);

    expect(response.status).toBe(201);

    expect(response.body.user).toMatchObject({
      name: validUser.name,
      email: validUser.email,
      role: "user",
    });

    expect(response.body.user.id).toBeDefined();
  });

  it("rejects registration with an existing email", async () => {
    const firstResponse = await request(app)
      .post("/api/auth/register")
      .send(validUser);

    expect(firstResponse.status).toBe(201);

    const response = await request(app)
      .post("/api/auth/register")
      .send(validUser);

    expect(response.status).toBe(409);

    const count = await mongoose.connection
      .collection("users")
      .countDocuments({ email: validUser.email });

    expect(count).toBe(1);
  });

  it("rejects an invalid email address", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({
        ...validUser,
        email: "invalid-email",
      });

    expect(response.status).toBe(400);
  });

  it.each(["name", "email", "password"] as const)(
    "rejects registration without %s",
    async (field) => {
      const payload: Partial<typeof validUser> = {
        ...validUser,
      };

      delete payload[field];

      const response = await request(app)
        .post("/api/auth/register")
        .send(payload);

      expect(response.status).toBe(400);
    },
  );

  it("rejects a password shorter than eight characters", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({
        ...validUser,
        password: "123",
      });

    expect(response.status).toBe(400);
  });

  it("rejects passwords exceeding the bcrypt byte limit", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({
        ...validUser,
        password: "a".repeat(73),
      });

    expect(response.status).toBe(400);
  });

  it("prevents users from registering as administrators", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({
        ...validUser,
        role: "admin",
      });

    expect(response.status).toBe(400);
  });

  it("stores a hashed password in the database", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send(validUser);

    expect(response.status).toBe(201);

    const user = await mongoose.connection
      .collection("users")
      .findOne({ email: validUser.email });

    expect(user).not.toBeNull();

    if (!user) {
      throw new Error("Registered user was not found");
    }

    expect(user.password).not.toBe(validUser.password);

    const passwordMatches = await bcrypt.compare(
      validUser.password,
      user.password,
    );

    expect(passwordMatches).toBe(true);
  });

  it("does not expose the password in the response", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send(validUser);

    expect(response.status).toBe(201);
    expect(response.body.user).not.toHaveProperty("password");
  });

  it("normalizes email addresses before storing them", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({
        ...validUser,
        email: "  TEST@EXAMPLE.COM  ",
      });

    expect(response.status).toBe(201);
    expect(response.body.user.email).toBe("test@example.com");

    const user = await mongoose.connection
      .collection("users")
      .findOne({ email: "test@example.com" });

    expect(user).not.toBeNull();
  });
});
