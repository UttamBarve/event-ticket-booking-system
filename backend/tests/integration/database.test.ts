import { describe, it, expect, beforeAll, afterAll } from "vitest";

import mongoose, { type Connection } from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";

describe("MongoDB test infrastructure", () => {
  let replicaSet: MongoMemoryReplSet | undefined;
  let connection: Connection | undefined;

  beforeAll(async () => {
    replicaSet = await MongoMemoryReplSet.create({
      replSet: {
        count: 1,
        storageEngine: "wiredTiger",
      },
    });

    connection = await mongoose
      .createConnection(replicaSet.getUri(), {
        dbName: "event_booking_test",
      })
      .asPromise();
  });

  afterAll(async () => {
    try {
      await connection?.close();
    } finally {
      await replicaSet?.stop();
    }
  });

  it("connects to the isolated test database", () => {
    expect(connection?.readyState).toBe(1);
  });

  it("supports database transactions", async () => {
    if (!connection) {
      throw new Error("Test database is not connected");
    }

    await connection.createCollection("foundation_checks");

    const collection = connection.collection("foundation_checks");

    const session = await connection.startSession();

    try {
      await session.withTransaction(async () => {
        await collection.insertOne({ name: "transaction-check" }, { session });
      });

      const result = await collection.findOne({
        name: "transaction-check",
      });

      expect(result).not.toBeNull();
    } finally {
      await session.endSession();
    }
  });
});
