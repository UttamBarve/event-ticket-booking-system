import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";

import request from "supertest";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";

import { createApp } from "../../src/app";

import { connectDatabase, disconnectDatabase } from "../../src/config/database";

describe("Event creation", () => {
  const testSecret = "event-booking-test-secret-at-least-32-characters";

  const app = createApp("http://localhost:5173", testSecret);

  let replicaSet: MongoMemoryReplSet | undefined;

  const validEvent = {
    eventCode: "EVT001",
    name: "Music Festival",
    venue: "Mumbai",
    category: "Music",
    dateTime: new Date(Date.now() + 86400000).toISOString(),
    ticketPrice: 49900,
    seatsAvailable: 100,
  };

  function createToken(role: "user" | "admin") {
    return jwt.sign({ role }, testSecret, {
      subject: "507f1f77bcf86cd799439011",
      expiresIn: "1h",
      algorithm: "HS256",
    });
  }

  const adminToken = createToken("admin");
  const userToken = createToken("user");

  beforeAll(async () => {
    replicaSet = await MongoMemoryReplSet.create({
      replSet: {
        count: 1,
        storageEngine: "wiredTiger",
      },
    });

    await connectDatabase(replicaSet.getUri("event_booking_events_test"));
  });

  beforeEach(async () => {
    await mongoose.connection.collection("events").deleteMany({});
  });

  afterAll(async () => {
    try {
      await disconnectDatabase();
    } finally {
      await replicaSet?.stop();
    }
  });

  it("allows an administrator to create an event", async () => {
    const response = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(validEvent);

    expect(response.status).toBe(201);

    expect(response.body.event).toMatchObject(validEvent);

    expect(response.body.event.id).toBeDefined();

    const event = await mongoose.connection
      .collection("events")
      .findOne({ eventCode: validEvent.eventCode });

    expect(event).not.toBeNull();
    expect(event?.seatsAvailable).toBe(100);
    expect(event?.ticketPrice).toBe(49900);
  });

  it("rejects unauthenticated event creation", async () => {
    const response = await request(app).post("/api/events").send(validEvent);

    expect(response.status).toBe(401);
  });

  it("prevents regular users from creating events", async () => {
    const response = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${userToken}`)
      .send(validEvent);

    expect(response.status).toBe(403);
  });

  it("rejects duplicate event codes", async () => {
    const firstResponse = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(validEvent);

    expect(firstResponse.status).toBe(201);

    const response = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        ...validEvent,
        eventCode: " evt001 ",
      });

    expect(response.status).toBe(409);

    const count = await mongoose.connection
      .collection("events")
      .countDocuments({ eventCode: "EVT001" });

    expect(count).toBe(1);
  });

  it("prevents simultaneous creation of duplicate events", async () => {
    const responses = await Promise.all([
      request(app)
        .post("/api/events")
        .set("Authorization", `Bearer ${adminToken}`)
        .send(validEvent),

      request(app)
        .post("/api/events")
        .set("Authorization", `Bearer ${adminToken}`)
        .send(validEvent),
    ]);

    const statuses = responses.map((response) => response.status).sort();

    expect(statuses).toEqual([201, 409]);

    const count = await mongoose.connection
      .collection("events")
      .countDocuments({ eventCode: validEvent.eventCode });

    expect(count).toBe(1);
  });

  it.each([
    ["empty event code", { eventCode: "" }],
    ["empty name", { name: "" }],
    ["empty venue", { venue: "" }],
    ["empty category", { category: "" }],
    ["invalid date", { dateTime: "invalid-date" }],
    ["negative ticket price", { ticketPrice: -100 }],
    ["fractional ticket price", { ticketPrice: 10.5 }],
    ["zero available seats", { seatsAvailable: 0 }],
    ["fractional seats", { seatsAvailable: 2.5 }],
    ["past event date", { dateTime: "2000-01-01T10:00:00Z" }],
  ])("rejects an event with %s", async (_label, overrides) => {
    const response = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        ...validEvent,
        ...overrides,
      });

    expect(response.status).toBe(400);
  });
});
