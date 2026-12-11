import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { MongoMemoryReplSet } from "mongodb-memory-server";

import { createApp } from "../../src/app";
import { connectDatabase, disconnectDatabase } from "../../src/config/database";

describe("User registration", () => {
  const app = createApp();

  let replicaSet: MongoMemoryReplSet | undefined;

  beforeAll(async () => {
    replicaSet = await MongoMemoryReplSet.create({
      replSet: {
        count: 1,
        storageEngine: "wiredTiger",
      },
    });

    await connectDatabase(replicaSet.getUri("event_booking_auth_test"));
  });

  afterAll(async () => {
    try {
      await disconnectDatabase();
    } finally {
      await replicaSet?.stop();
    }
  });

  it("registers a user with valid credentials", async () => {
    const response = await request(app).post("/api/auth/register").send({
      name: "Test User",
      email: "test@example.com",
      password: "Password123!",
    });

    expect(response.status).toBe(201);
  });
});
