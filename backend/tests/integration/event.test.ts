import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";

import request from "supertest";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import { Event } from "../../src/models/event.model";
import { createApp } from "../../src/app";

import { connectDatabase, disconnectDatabase } from "../../src/config/database";

describe("Events API", () => {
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

  describe("Upcoming events retrieval", () => {
    async function seedEvent(
      eventCode: string,
      offsetInDays: number,
      seatsAvailable = 100,
    ) {
      return Event.create({
        ...validEvent,
        eventCode,
        dateTime: new Date(Date.now() + offsetInDays * 86400000),
        seatsAvailable,
      });
    }

    it("allows authenticated users to retrieve upcoming events", async () => {
      const event = await seedEvent("EVT101", 1);

      const response = await request(app)
        .get("/api/events")
        .set("Authorization", `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      expect(response.body.events).toHaveLength(1);

      expect(response.body.events[0]).toEqual({
        id: event._id.toString(),
        eventCode: event.eventCode,
        name: event.name,
        venue: event.venue,
        category: event.category,
        dateTime: event.dateTime.toISOString(),
        ticketPrice: event.ticketPrice,
        seatsAvailable: event.seatsAvailable,
        createdAt: event.createdAt.toISOString(),
        updatedAt: event.updatedAt.toISOString(),
      });
    });

    it("allows administrators to retrieve upcoming events", async () => {
      await seedEvent("EVT101", 1);

      const response = await request(app)
        .get("/api/events")
        .set("Authorization", `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.events).toHaveLength(1);
    });

    it("rejects unauthenticated requests", async () => {
      const response = await request(app).get("/api/events");

      expect(response.status).toBe(401);
    });

    it("excludes past events", async () => {
      await seedEvent("EVT101", -1);
      await seedEvent("EVT102", 1);

      const response = await request(app)
        .get("/api/events")
        .set("Authorization", `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      expect(response.body.events).toHaveLength(1);
      expect(response.body.events[0].eventCode).toBe("EVT102");
    });

    it("returns upcoming events in chronological order", async () => {
      await seedEvent("EVT103", 3);
      await seedEvent("EVT101", 1);
      await seedEvent("EVT102", 2);

      const response = await request(app)
        .get("/api/events")
        .set("Authorization", `Bearer ${userToken}`);

      expect(response.status).toBe(200);

      expect(
        response.body.events.map(
          (event: { eventCode: string }) => event.eventCode,
        ),
      ).toEqual(["EVT101", "EVT102", "EVT103"]);
    });

    it("returns an empty array when no upcoming events exist", async () => {
      await seedEvent("EVT101", -1);

      const response = await request(app)
        .get("/api/events")
        .set("Authorization", `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      expect(response.body.events).toEqual([]);
    });

    it("includes sold-out upcoming events", async () => {
      await seedEvent("EVT101", 1, 0);

      const response = await request(app)
        .get("/api/events")
        .set("Authorization", `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      expect(response.body.events).toHaveLength(1);
      expect(response.body.events[0].seatsAvailable).toBe(0);
    });
  });
});
