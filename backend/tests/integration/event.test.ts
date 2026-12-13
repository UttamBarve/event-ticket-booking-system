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
    await mongoose.connection.collection("bookings").deleteMany({});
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
  describe("Event update", () => {
    async function seedEvent(eventCode = "EVT101") {
      return Event.create({
        ...validEvent,
        eventCode,
      });
    }

    it("allows administrators to update event details", async () => {
      const event = await seedEvent();

      const response = await request(app)
        .put(`/api/events/${event.id}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          name: "Updated Music Festival",
          ticketPrice: 59900,
        });

      expect(response.status).toBe(200);

      expect(response.body.event).toMatchObject({
        id: event.id,
        name: "Updated Music Festival",
        ticketPrice: 59900,
        seatsAvailable: 100,
      });

      const updated = await Event.findById(event.id);

      expect(updated?.name).toBe("Updated Music Festival");
      expect(updated?.ticketPrice).toBe(59900);
      expect(updated?.seatsAvailable).toBe(100);
    });

    it("rejects unauthenticated event updates", async () => {
      const event = await seedEvent();

      const response = await request(app)
        .put(`/api/events/${event.id}`)
        .send({ name: "Updated Event" });

      expect(response.status).toBe(401);
    });

    it("prevents regular users from updating events", async () => {
      const event = await seedEvent();

      const response = await request(app)
        .put(`/api/events/${event.id}`)
        .set("Authorization", `Bearer ${userToken}`)
        .send({ name: "Updated Event" });

      expect(response.status).toBe(403);
    });

    it("rejects invalid event IDs", async () => {
      const response = await request(app)
        .put("/api/events/invalid-id")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ name: "Updated Event" });

      expect(response.status).toBe(400);
    });

    it("returns 404 when the event does not exist", async () => {
      const id = new mongoose.Types.ObjectId().toString();

      const response = await request(app)
        .put(`/api/events/${id}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ name: "Updated Event" });

      expect(response.status).toBe(404);
    });

    it("rejects duplicate event codes", async () => {
      await seedEvent("EVT101");
      const event = await seedEvent("EVT102");

      const response = await request(app)
        .put(`/api/events/${event.id}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ eventCode: " evt101 " });

      expect(response.status).toBe(409);

      const unchanged = await Event.findById(event.id);

      expect(unchanged?.eventCode).toBe("EVT102");
    });

    it("allows an event to retain its existing code", async () => {
      const event = await seedEvent();

      const response = await request(app)
        .put(`/api/events/${event.id}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ eventCode: " evt101 " });

      expect(response.status).toBe(200);
      expect(response.body.event.eventCode).toBe("EVT101");
    });

    it.each([
      ["empty name", { name: "" }],
      ["negative ticket price", { ticketPrice: -100 }],
      ["fractional ticket price", { ticketPrice: 10.5 }],
      ["past event date", { dateTime: "2000-01-01T10:00:00Z" }],
      ["direct seat modification", { seatsAvailable: 500 }],
      ["empty request", {}],
      ["unexpected field", { status: "cancelled" }],
    ])("rejects updates containing %s", async (_label, data) => {
      const event = await seedEvent();

      const response = await request(app)
        .put(`/api/events/${event.id}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send(data);

      expect(response.status).toBe(400);

      const unchanged = await Event.findById(event.id);

      expect(unchanged?.name).toBe(validEvent.name);
      expect(unchanged?.ticketPrice).toBe(validEvent.ticketPrice);
      expect(unchanged?.seatsAvailable).toBe(100);
    });
  });

  describe("Event deletion", () => {
    async function seedEvent() {
      return Event.create({
        ...validEvent,
        eventCode: "EVT201",
      });
    }

    it("allows administrators to delete events", async () => {
      const event = await seedEvent();

      const response = await request(app)
        .delete(`/api/events/${event.id}`)
        .set("Authorization", `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(await Event.findById(event.id)).toBeNull();
    });

    it("rejects unauthenticated event deletion", async () => {
      const event = await seedEvent();

      const response = await request(app).delete(`/api/events/${event.id}`);

      expect(response.status).toBe(401);
      expect(await Event.findById(event.id)).not.toBeNull();
    });

    it("prevents regular users from deleting events", async () => {
      const event = await seedEvent();

      const response = await request(app)
        .delete(`/api/events/${event.id}`)
        .set("Authorization", `Bearer ${userToken}`);

      expect(response.status).toBe(403);
      expect(await Event.findById(event.id)).not.toBeNull();
    });

    it("rejects invalid event IDs", async () => {
      const response = await request(app)
        .delete("/api/events/invalid-id")
        .set("Authorization", `Bearer ${adminToken}`);

      expect(response.status).toBe(400);
    });

    it("returns 404 when deleting a nonexistent event", async () => {
      const id = new mongoose.Types.ObjectId().toString();

      const response = await request(app)
        .delete(`/api/events/${id}`)
        .set("Authorization", `Bearer ${adminToken}`);

      expect(response.status).toBe(404);
    });

    it("prevents deletion when confirmed bookings exist", async () => {
      const event = await seedEvent();

      await mongoose.connection.collection("bookings").insertOne({
        event: event._id,
        user: new mongoose.Types.ObjectId(),
        tickets: 2,
        totalPrice: 99800,
        status: "confirmed",
      });

      const response = await request(app)
        .delete(`/api/events/${event.id}`)
        .set("Authorization", `Bearer ${adminToken}`);

      expect(response.status).toBe(409);
      expect(await Event.findById(event.id)).not.toBeNull();
    });

    it("allows deletion when only cancelled bookings exist", async () => {
      const event = await seedEvent();

      await mongoose.connection.collection("bookings").insertOne({
        event: event._id,
        user: new mongoose.Types.ObjectId(),
        tickets: 2,
        totalPrice: 99800,
        status: "cancelled",
      });

      const response = await request(app)
        .delete(`/api/events/${event.id}`)
        .set("Authorization", `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(await Event.findById(event.id)).toBeNull();

      const booking = await mongoose.connection
        .collection("bookings")
        .findOne({ event: event._id });

      expect(booking?.status).toBe("cancelled");
    });
  });
  describe("Event search and filtering", () => {
    const baseTime = Date.now();

    function dateAfter(days: number) {
      return new Date(baseTime + days * 86400000);
    }

    beforeEach(async () => {
      await Event.create([
        {
          ...validEvent,
          eventCode: "SEARCH001",
          name: "Music Festival",
          venue: "Mumbai",
          category: "Music",
          dateTime: dateAfter(1),
          ticketPrice: 20000,
        },
        {
          ...validEvent,
          eventCode: "SEARCH002",
          name: "Technology Conference",
          venue: "Pune",
          category: "Technology",
          dateTime: dateAfter(2),
          ticketPrice: 50000,
        },
        {
          ...validEvent,
          eventCode: "SEARCH003",
          name: "Music Night (Live)",
          venue: "Pune",
          category: "Music",
          dateTime: dateAfter(3),
          ticketPrice: 80000,
        },
        {
          ...validEvent,
          eventCode: "SEARCH004",
          name: "Past Music Festival",
          venue: "Mumbai",
          category: "Music",
          dateTime: dateAfter(-1),
          ticketPrice: 10000,
        },
      ]);
    });

    function eventCodes(events: { eventCode: string }[]) {
      return events.map((event) => event.eventCode);
    }

    it.each([
      ["name", "MUSIC", ["SEARCH001", "SEARCH003"]],
      ["venue", "pune", ["SEARCH002", "SEARCH003"]],
      ["category", "tech", ["SEARCH002"]],
    ])("searches events by %s", async (field, value, expected) => {
      const response = await request(app)
        .get("/api/events/search")
        .set("Authorization", `Bearer ${userToken}`)
        .query({ [field]: value });

      expect(response.status).toBe(200);
      expect(eventCodes(response.body.events)).toEqual(expected);
    });

    it("treats regular expression characters as literal text", async () => {
      const response = await request(app)
        .get("/api/events/search")
        .set("Authorization", `Bearer ${userToken}`)
        .query({ name: "(Live)" });

      expect(response.status).toBe(200);
      expect(eventCodes(response.body.events)).toEqual(["SEARCH003"]);

      const wildcardResponse = await request(app)
        .get("/api/events/search")
        .set("Authorization", `Bearer ${userToken}`)
        .query({ name: ".*" });

      expect(wildcardResponse.status).toBe(200);
      expect(wildcardResponse.body.events).toEqual([]);
    });

    it("filters events by an inclusive date range", async () => {
      const response = await request(app)
        .get("/api/events/search")
        .set("Authorization", `Bearer ${userToken}`)
        .query({
          fromDate: dateAfter(1).toISOString(),
          toDate: dateAfter(2).toISOString(),
        });

      expect(response.status).toBe(200);
      expect(eventCodes(response.body.events)).toEqual([
        "SEARCH001",
        "SEARCH002",
      ]);
    });

    it("filters events by an inclusive price range", async () => {
      const response = await request(app)
        .get("/api/events/search")
        .set("Authorization", `Bearer ${userToken}`)
        .query({
          minPrice: 20000,
          maxPrice: 50000,
        });

      expect(response.status).toBe(200);
      expect(eventCodes(response.body.events)).toEqual([
        "SEARCH001",
        "SEARCH002",
      ]);
    });

    it("combines multiple filters using AND conditions", async () => {
      const response = await request(app)
        .get("/api/events/search")
        .set("Authorization", `Bearer ${userToken}`)
        .query({
          category: "music",
          venue: "pune",
          minPrice: 50000,
        });

      expect(response.status).toBe(200);
      expect(eventCodes(response.body.events)).toEqual(["SEARCH003"]);
    });

    it("returns an empty array when no events match", async () => {
      const response = await request(app)
        .get("/api/events/search")
        .set("Authorization", `Bearer ${userToken}`)
        .query({ name: "Nonexistent Event" });

      expect(response.status).toBe(200);
      expect(response.body.events).toEqual([]);
    });

    it("returns all upcoming events chronologically without filters", async () => {
      const response = await request(app)
        .get("/api/events/search")
        .set("Authorization", `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      expect(eventCodes(response.body.events)).toEqual([
        "SEARCH001",
        "SEARCH002",
        "SEARCH003",
      ]);
    });

    it("allows administrators to search events", async () => {
      const response = await request(app)
        .get("/api/events/search")
        .set("Authorization", `Bearer ${adminToken}`)
        .query({ category: "music" });

      expect(response.status).toBe(200);
      expect(response.body.events).toHaveLength(2);
    });

    it("rejects unauthenticated search requests", async () => {
      const response = await request(app).get("/api/events/search");

      expect(response.status).toBe(401);
    });

    it.each([
      ["invalid date", "fromDate=invalid"],
      [
        "reversed date range",
        `fromDate=${dateAfter(3).toISOString()}&toDate=${dateAfter(1).toISOString()}`,
      ],
      ["negative price", "minPrice=-100"],
      ["fractional price", "minPrice=10.5"],
      ["unsafe integer price", "maxPrice=9007199254740992"],
      ["reversed price range", "minPrice=50000&maxPrice=10000"],
      ["repeated parameter", "name=music&name=technology"],
      ["unexpected parameter", "unknown=value"],
      ["empty search text", "name=%20"],
    ])("rejects searches with %s", async (_label, query) => {
      const response = await request(app)
        .get(`/api/events/search?${query}`)
        .set("Authorization", `Bearer ${userToken}`);

      expect(response.status).toBe(400);
    });
  });
  describe("Ticket booking", () => {
    async function seedBookingEvent(
      overrides: Partial<typeof validEvent> = {},
    ) {
      return Event.create({
        ...validEvent,
        eventCode: "BOOK001",
        ...overrides,
      });
    }

    function book(eventId: string, tickets: number) {
      return request(app)
        .post(`/api/events/${eventId}/book`)
        .set("Authorization", `Bearer ${userToken}`)
        .send({ tickets });
    }

    function bookings() {
      return mongoose.connection.collection("bookings");
    }

    it("creates a confirmed booking and deducts seats", async () => {
      const event = await seedBookingEvent();

      const response = await book(event.id, 2);

      expect(response.status).toBe(201);

      expect(response.body.booking).toMatchObject({
        eventId: event.id,
        userId: "507f1f77bcf86cd799439011",
        tickets: 2,
        ticketPrice: 49900,
        totalPrice: 99800,
        status: "confirmed",
        eventSnapshot: {
          eventCode: event.eventCode,
          name: event.name,
          venue: event.venue,
          category: event.category,
          dateTime: event.dateTime.toISOString(),
        },
      });

      expect(response.body.booking.id).toBeDefined();

      const updated = await Event.findById(event.id);

      expect(updated?.seatsAvailable).toBe(98);

      const stored = await bookings().findOne({
        event: event._id,
      });

      expect(stored?.tickets).toBe(2);
      expect(stored?.totalPrice).toBe(99800);
      expect(stored?.status).toBe("confirmed");
      expect(stored?.user.toString()).toBe("507f1f77bcf86cd799439011");
    });

    it("rejects unauthenticated booking requests", async () => {
      const event = await seedBookingEvent();

      const response = await request(app)
        .post(`/api/events/${event.id}/book`)
        .send({ tickets: 2 });

      expect(response.status).toBe(401);
      expect(await bookings().countDocuments()).toBe(0);
    });

    it("allows authenticated administrators to book tickets", async () => {
      const event = await seedBookingEvent();

      const response = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ tickets: 1 });

      expect(response.status).toBe(201);
      expect(response.body.booking.tickets).toBe(1);
    });

    it("rejects an invalid event ID", async () => {
      const response = await book("invalid-id", 2);

      expect(response.status).toBe(400);
    });

    it("returns 404 for a nonexistent event", async () => {
      const id = new mongoose.Types.ObjectId().toString();

      const response = await book(id, 2);

      expect(response.status).toBe(404);
      expect(await bookings().countDocuments()).toBe(0);
    });

    it.each([
      ["zero tickets", { tickets: 0 }],
      ["negative tickets", { tickets: -2 }],
      ["fractional tickets", { tickets: 1.5 }],
      ["string tickets", { tickets: "2" }],
      ["missing tickets", {}],
      ["unsafe integer", { tickets: 9007199254740992 }],
      ["unexpected user ID", { tickets: 2, userId: "other-user" }],
    ])("rejects bookings containing %s", async (_label, body) => {
      const event = await seedBookingEvent();

      const response = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set("Authorization", `Bearer ${userToken}`)
        .send(body);

      expect(response.status).toBe(400);

      const unchanged = await Event.findById(event.id);

      expect(unchanged?.seatsAvailable).toBe(100);
      expect(await bookings().countDocuments()).toBe(0);
    });

    it("prevents booking past events", async () => {
      const event = await seedBookingEvent({
        dateTime: "2000-01-01T10:00:00Z",
      });

      const response = await book(event.id, 2);

      expect(response.status).toBe(409);
      expect(await bookings().countDocuments()).toBe(0);

      const unchanged = await Event.findById(event.id);

      expect(unchanged?.seatsAvailable).toBe(100);
    });

    it("prevents booking sold-out events", async () => {
      const event = await seedBookingEvent({
        seatsAvailable: 0,
      });

      const response = await book(event.id, 1);

      expect(response.status).toBe(409);
      expect(await bookings().countDocuments()).toBe(0);

      const unchanged = await Event.findById(event.id);

      expect(unchanged?.seatsAvailable).toBe(0);
    });

    it("rejects bookings exceeding available seats", async () => {
      const event = await seedBookingEvent({
        seatsAvailable: 3,
      });

      const response = await book(event.id, 4);

      expect(response.status).toBe(409);

      const unchanged = await Event.findById(event.id);

      expect(unchanged?.seatsAvailable).toBe(3);
      expect(await bookings().countDocuments()).toBe(0);
    });

    it("allows booking all remaining seats", async () => {
      const event = await seedBookingEvent({
        seatsAvailable: 3,
      });

      const response = await book(event.id, 3);

      expect(response.status).toBe(201);

      const updated = await Event.findById(event.id);

      expect(updated?.seatsAvailable).toBe(0);
      expect(await bookings().countDocuments()).toBe(1);
    });

    it("preserves the original booking price and event details", async () => {
      const event = await seedBookingEvent();

      const response = await book(event.id, 2);

      expect(response.status).toBe(201);

      await Event.findByIdAndUpdate(event.id, {
        ticketPrice: 99900,
        name: "Renamed Festival",
      });

      const booking = await bookings().findOne({
        event: event._id,
      });

      expect(booking?.ticketPrice).toBe(49900);
      expect(booking?.totalPrice).toBe(99800);
      expect(booking?.eventSnapshot.name).toBe(validEvent.name);
    });

    it("prevents overbooking during simultaneous requests", async () => {
      const event = await seedBookingEvent({
        seatsAvailable: 5,
      });

      const responses = await Promise.all([
        book(event.id, 4),
        book(event.id, 4),
      ]);

      const statuses = responses.map((response) => response.status).sort();

      expect(statuses).toEqual([201, 409]);

      const updated = await Event.findById(event.id);

      expect(updated?.seatsAvailable).toBe(1);

      expect(await bookings().countDocuments()).toBe(1);

      const booking = await bookings().findOne({
        event: event._id,
      });

      expect(booking?.tickets).toBe(4);
    });

    it("rolls back seat deduction when total price is unsafe", async () => {
      const event = await seedBookingEvent({
        ticketPrice: Number.MAX_SAFE_INTEGER,
        seatsAvailable: 5,
      });

      const response = await book(event.id, 2);

      expect(response.status).toBe(409);

      const unchanged = await Event.findById(event.id);

      expect(unchanged?.seatsAvailable).toBe(5);
      expect(await bookings().countDocuments()).toBe(0);
    });

    it("rolls back seat deduction when booking insertion fails", async () => {
      const event = await seedBookingEvent({
        seatsAvailable: 10,
      });

      const first = await book(event.id, 2);

      expect(first.status).toBe(201);

      const indexName = await bookings().createIndex(
        { event: 1 },
        {
          unique: true,
          name: "test_only_unique_booking_event",
        },
      );

      try {
        const response = await book(event.id, 3);

        expect(response.status).toBe(500);

        const updated = await Event.findById(event.id);

        expect(updated?.seatsAvailable).toBe(8);
        expect(await bookings().countDocuments()).toBe(1);
      } finally {
        await bookings().dropIndex(indexName);
      }
    });
  });
  describe("My bookings", () => {
    const otherUserId = "507f1f77bcf86cd799439012";

    const otherUserToken = jwt.sign({ role: "user" }, testSecret, {
      subject: otherUserId,
      expiresIn: "1h",
      algorithm: "HS256",
    });

    async function seedEvent() {
      return Event.create({
        ...validEvent,
        eventCode: "MYBOOK001",
      });
    }

    async function createTestBooking(
      eventId: string,
      token = userToken,
      tickets = 2,
    ) {
      const response = await request(app)
        .post(`/api/events/${eventId}/book`)
        .set("Authorization", `Bearer ${token}`)
        .send({ tickets });

      expect(response.status).toBe(201);

      return response.body.booking;
    }

    function getMyBookings(token = userToken) {
      return request(app)
        .get("/api/bookings/me")
        .set("Authorization", `Bearer ${token}`);
    }

    it("rejects unauthenticated requests", async () => {
      const response = await request(app).get("/api/bookings/me");

      expect(response.status).toBe(401);
    });

    it("returns an empty array when the user has no bookings", async () => {
      const response = await getMyBookings();

      expect(response.status).toBe(200);
      expect(response.body.bookings).toEqual([]);
    });

    it("returns only bookings belonging to the authenticated user", async () => {
      const event = await seedEvent();

      const ownBooking = await createTestBooking(event.id);

      await createTestBooking(event.id, otherUserToken);

      const response = await getMyBookings();

      expect(response.status).toBe(200);
      expect(response.body.bookings).toHaveLength(1);
      expect(response.body.bookings[0]).toEqual(ownBooking);
    });

    it("returns bookings in reverse chronological order", async () => {
      const event = await seedEvent();

      const first = await createTestBooking(event.id);
      const second = await createTestBooking(event.id);

      const bookings = mongoose.connection.collection("bookings");

      await bookings.updateOne(
        { _id: new mongoose.Types.ObjectId(first.id) },
        {
          $set: {
            createdAt: new Date("2026-01-01T10:00:00Z"),
          },
        },
      );

      await bookings.updateOne(
        { _id: new mongoose.Types.ObjectId(second.id) },
        {
          $set: {
            createdAt: new Date("2026-01-02T10:00:00Z"),
          },
        },
      );

      const response = await getMyBookings();

      expect(response.status).toBe(200);

      expect(
        response.body.bookings.map((booking: { id: string }) => booking.id),
      ).toEqual([second.id, first.id]);
    });

    it("includes bookings for past events", async () => {
      const event = await seedEvent();

      const booking = await createTestBooking(event.id);

      await Event.findByIdAndUpdate(event.id, {
        dateTime: new Date("2000-01-01T10:00:00Z"),
      });

      const response = await getMyBookings();

      expect(response.status).toBe(200);
      expect(response.body.bookings).toHaveLength(1);
      expect(response.body.bookings[0].id).toBe(booking.id);
    });

    it("preserves cancelled booking history after event deletion", async () => {
      const event = await seedEvent();

      const booking = await createTestBooking(event.id);

      await mongoose.connection.collection("bookings").updateOne(
        {
          _id: new mongoose.Types.ObjectId(booking.id),
        },
        {
          $set: {
            status: "cancelled",
          },
        },
      );

      const deletion = await request(app)
        .delete(`/api/events/${event.id}`)
        .set("Authorization", `Bearer ${adminToken}`);

      expect(deletion.status).toBe(200);

      const response = await getMyBookings();

      expect(response.status).toBe(200);
      expect(response.body.bookings).toHaveLength(1);

      expect(response.body.bookings[0]).toMatchObject({
        id: booking.id,
        eventId: event.id,
        status: "cancelled",
        ticketPrice: 49900,
        totalPrice: 99800,
        eventSnapshot: {
          eventCode: event.eventCode,
          name: event.name,
        },
      });
    });

    it("restricts administrators to their own bookings", async () => {
      const event = await seedEvent();

      const adminBooking = await createTestBooking(event.id, adminToken);

      await createTestBooking(event.id, otherUserToken);

      const response = await getMyBookings(adminToken);

      expect(response.status).toBe(200);
      expect(response.body.bookings).toHaveLength(1);

      expect(response.body.bookings[0].id).toBe(adminBooking.id);
    });
  });
  describe("Booking cancellation", () => {
    const otherUserId = "507f1f77bcf86cd799439012";

    function createOtherToken(role: "user" | "admin") {
      return jwt.sign({ role }, testSecret, {
        subject: otherUserId,
        expiresIn: "1h",
        algorithm: "HS256",
      });
    }

    async function seedBooking() {
      const event = await Event.create({
        ...validEvent,
        eventCode: "CANCEL001",
        seatsAvailable: 10,
      });

      const response = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set("Authorization", `Bearer ${userToken}`)
        .send({ tickets: 3 });

      expect(response.status).toBe(201);

      return {
        event,
        booking: response.body.booking,
      };
    }

    function cancel(bookingId: string, token = userToken) {
      return request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set("Authorization", `Bearer ${token}`);
    }

    function bookings() {
      return mongoose.connection.collection("bookings");
    }

    it("cancels a booking and restores its seats", async () => {
      const { event, booking } = await seedBooking();

      const response = await cancel(booking.id);

      expect(response.status).toBe(200);

      expect(response.body.booking).toMatchObject({
        id: booking.id,
        status: "cancelled",
        tickets: 3,
        ticketPrice: 49900,
        totalPrice: 149700,
      });

      const updatedEvent = await Event.findById(event.id);

      expect(updatedEvent?.seatsAvailable).toBe(10);

      const storedBooking = await bookings().findOne({
        _id: new mongoose.Types.ObjectId(booking.id),
      });

      expect(storedBooking?.status).toBe("cancelled");
      expect(await bookings().countDocuments()).toBe(1);
    });

    it("rejects unauthenticated cancellation requests", async () => {
      const { booking } = await seedBooking();

      const response = await request(app).post(
        `/api/bookings/${booking.id}/cancel`,
      );

      expect(response.status).toBe(401);
    });

    it.each(["user", "admin"] as const)(
      "prevents another %s from cancelling a booking",
      async (role) => {
        const { event, booking } = await seedBooking();

        const response = await cancel(booking.id, createOtherToken(role));

        expect(response.status).toBe(404);

        const unchanged = await Event.findById(event.id);

        expect(unchanged?.seatsAvailable).toBe(7);

        const stored = await bookings().findOne({
          _id: new mongoose.Types.ObjectId(booking.id),
        });

        expect(stored?.status).toBe("confirmed");
      },
    );

    it("rejects invalid booking IDs", async () => {
      const response = await cancel("invalid-id");

      expect(response.status).toBe(400);
    });

    it("returns 404 for nonexistent bookings", async () => {
      const id = new mongoose.Types.ObjectId().toString();

      const response = await cancel(id);

      expect(response.status).toBe(404);
    });

    it("prevents repeated cancellation", async () => {
      const { event, booking } = await seedBooking();

      const first = await cancel(booking.id);
      const second = await cancel(booking.id);

      expect(first.status).toBe(200);
      expect(second.status).toBe(409);

      const updated = await Event.findById(event.id);

      expect(updated?.seatsAvailable).toBe(10);
    });

    it("prevents cancellation after the event has started", async () => {
      const { event, booking } = await seedBooking();

      await Event.findByIdAndUpdate(event.id, {
        dateTime: new Date("2000-01-01T10:00:00Z"),
      });

      const response = await cancel(booking.id);

      expect(response.status).toBe(409);

      const unchanged = await Event.findById(event.id);

      expect(unchanged?.seatsAvailable).toBe(7);

      const stored = await bookings().findOne({
        _id: new mongoose.Types.ObjectId(booking.id),
      });

      expect(stored?.status).toBe("confirmed");
    });

    it("prevents simultaneous double cancellation", async () => {
      const { event, booking } = await seedBooking();

      const responses = await Promise.all([
        cancel(booking.id),
        cancel(booking.id),
      ]);

      const statuses = responses.map((response) => response.status).sort();

      expect(statuses).toEqual([200, 409]);

      const updated = await Event.findById(event.id);

      expect(updated?.seatsAvailable).toBe(10);

      const stored = await bookings().findOne({
        _id: new mongoose.Types.ObjectId(booking.id),
      });

      expect(stored?.status).toBe("cancelled");
    });

    it("prevents seat restoration beyond the safe integer limit", async () => {
      const { event, booking } = await seedBooking();

      await Event.findByIdAndUpdate(event.id, {
        seatsAvailable: Number.MAX_SAFE_INTEGER,
      });

      const response = await cancel(booking.id);

      expect(response.status).toBe(409);

      const unchanged = await Event.findById(event.id);

      expect(unchanged?.seatsAvailable).toBe(Number.MAX_SAFE_INTEGER);

      const stored = await bookings().findOne({
        _id: new mongoose.Types.ObjectId(booking.id),
      });

      expect(stored?.status).toBe("confirmed");
    });

    it("rolls back seat restoration when booking status update fails", async () => {
      const { event, booking } = await seedBooking();

      await bookings().insertOne({
        event: event._id,
        user: new mongoose.Types.ObjectId(),
        status: "cancelled",
      });

      const indexName = await bookings().createIndex(
        { status: 1 },
        {
          unique: true,
          name: "test_only_unique_booking_status",
        },
      );

      try {
        const response = await cancel(booking.id);

        expect(response.status).toBe(500);

        const unchanged = await Event.findById(event.id);

        expect(unchanged?.seatsAvailable).toBe(7);

        const stored = await bookings().findOne({
          _id: new mongoose.Types.ObjectId(booking.id),
        });

        expect(stored?.status).toBe("confirmed");
      } finally {
        await bookings().dropIndex(indexName);
      }
    });
  });
  describe("Admin add seats", () => {
    async function seedEvent(overrides: Partial<typeof validEvent> = {}) {
      return Event.create({
        ...validEvent,
        eventCode: "SEATS001",
        ...overrides,
      });
    }

    function addSeats(eventId: string, seats: number, token = adminToken) {
      return request(app)
        .post(`/api/events/${eventId}/add-seats`)
        .set("Authorization", `Bearer ${token}`)
        .send({ seats });
    }

    it("allows administrators to add seats to an event", async () => {
      const event = await seedEvent();

      const response = await addSeats(event.id, 50);

      expect(response.status).toBe(200);

      expect(response.body.event).toMatchObject({
        id: event.id,
        seatsAvailable: 150,
        ticketPrice: 49900,
        name: validEvent.name,
      });

      const updated = await Event.findById(event.id);

      expect(updated?.seatsAvailable).toBe(150);
      expect(updated?.ticketPrice).toBe(49900);
    });

    it("allows administrators to add seats to sold-out events", async () => {
      const event = await seedEvent({
        seatsAvailable: 0,
      });

      const response = await addSeats(event.id, 20);

      expect(response.status).toBe(200);
      expect(response.body.event.seatsAvailable).toBe(20);

      const updated = await Event.findById(event.id);

      expect(updated?.seatsAvailable).toBe(20);
    });

    it("rejects unauthenticated requests", async () => {
      const event = await seedEvent();

      const response = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .send({ seats: 50 });

      expect(response.status).toBe(401);

      const unchanged = await Event.findById(event.id);

      expect(unchanged?.seatsAvailable).toBe(100);
    });

    it("prevents regular users from adding seats", async () => {
      const event = await seedEvent();

      const response = await addSeats(event.id, 50, userToken);

      expect(response.status).toBe(403);

      const unchanged = await Event.findById(event.id);

      expect(unchanged?.seatsAvailable).toBe(100);
    });

    it("rejects invalid event IDs", async () => {
      const response = await addSeats("invalid-id", 50);

      expect(response.status).toBe(400);
    });

    it("returns 404 for nonexistent events", async () => {
      const id = new mongoose.Types.ObjectId().toString();

      const response = await addSeats(id, 50);

      expect(response.status).toBe(404);
    });

    it("prevents adding seats to past events", async () => {
      const event = await seedEvent({
        dateTime: "2000-01-01T10:00:00Z",
      });

      const response = await addSeats(event.id, 50);

      expect(response.status).toBe(409);

      const unchanged = await Event.findById(event.id);

      expect(unchanged?.seatsAvailable).toBe(100);
    });

    it.each([
      ["zero seats", { seats: 0 }],
      ["negative seats", { seats: -10 }],
      ["fractional seats", { seats: 2.5 }],
      ["string seats", { seats: "10" }],
      ["missing seats", {}],
      ["unsafe integer", { seats: 9007199254740992 }],
      ["unexpected field", { seats: 10, ticketPrice: 0 }],
    ])("rejects requests containing %s", async (_label, body) => {
      const event = await seedEvent();

      const response = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send(body);

      expect(response.status).toBe(400);

      const unchanged = await Event.findById(event.id);

      expect(unchanged?.seatsAvailable).toBe(100);
      expect(unchanged?.ticketPrice).toBe(49900);
    });

    it("prevents seat count integer overflow", async () => {
      const event = await seedEvent({
        seatsAvailable: Number.MAX_SAFE_INTEGER - 5,
      });

      const response = await addSeats(event.id, 10);

      expect(response.status).toBe(409);

      const unchanged = await Event.findById(event.id);

      expect(unchanged?.seatsAvailable).toBe(Number.MAX_SAFE_INTEGER - 5);
    });

    it("handles simultaneous seat additions without losing updates", async () => {
      const event = await seedEvent();

      const responses = await Promise.all([
        addSeats(event.id, 20),
        addSeats(event.id, 30),
      ]);

      expect(responses.map((response) => response.status)).toEqual([200, 200]);

      const updated = await Event.findById(event.id);

      expect(updated?.seatsAvailable).toBe(150);
    });
  });
  describe("Concurrent inventory regression", () => {
    async function seedEvent(seatsAvailable = 10) {
      return Event.create({
        ...validEvent,
        eventCode: "RACE001",
        dateTime: new Date(Date.now() + 86400000),
        seatsAvailable,
      });
    }

    function book(eventId: string, tickets: number) {
      return request(app)
        .post(`/api/events/${eventId}/book`)
        .set("Authorization", `Bearer ${userToken}`)
        .send({ tickets });
    }

    function cancel(bookingId: string) {
      return request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set("Authorization", `Bearer ${userToken}`);
    }

    function addSeats(eventId: string, seats: number) {
      return request(app)
        .post(`/api/events/${eventId}/add-seats`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ seats });
    }

    function deleteEvent(eventId: string) {
      return request(app)
        .delete(`/api/events/${eventId}`)
        .set("Authorization", `Bearer ${adminToken}`);
    }

    function bookings() {
      return mongoose.connection.collection("bookings");
    }

    it("maintains consistency during simultaneous booking and event deletion", async () => {
      const event = await seedEvent();

      const [bookingResponse, deletionResponse] = await Promise.all([
        book(event.id, 3),
        deleteEvent(event.id),
      ]);

      const storedEvent = await Event.findById(event.id);

      const confirmedBookings = await bookings().countDocuments({
        event: event._id,
        status: "confirmed",
      });

      expect([
        [201, 409],
        [404, 200],
      ]).toContainEqual([bookingResponse.status, deletionResponse.status]);

      if (bookingResponse.status === 201) {
        expect(storedEvent?.seatsAvailable).toBe(7);
        expect(confirmedBookings).toBe(1);
      } else {
        expect(storedEvent).toBeNull();
        expect(confirmedBookings).toBe(0);
      }
    });

    it("preserves inventory during simultaneous booking and seat addition", async () => {
      const event = await seedEvent(5);

      const [bookingResponse, additionResponse] = await Promise.all([
        book(event.id, 3),
        addSeats(event.id, 4),
      ]);

      expect(bookingResponse.status).toBe(201);
      expect(additionResponse.status).toBe(200);

      const updated = await Event.findById(event.id);

      expect(updated?.seatsAvailable).toBe(6);

      expect(
        await bookings().countDocuments({
          event: event._id,
          status: "confirmed",
        }),
      ).toBe(1);
    });

    it("preserves inventory during simultaneous booking and cancellation", async () => {
      const event = await seedEvent();

      const original = await book(event.id, 3);

      expect(original.status).toBe(201);

      const [bookingResponse, cancellationResponse] = await Promise.all([
        book(event.id, 4),
        cancel(original.body.booking.id),
      ]);

      expect(bookingResponse.status).toBe(201);
      expect(cancellationResponse.status).toBe(200);

      const updated = await Event.findById(event.id);

      expect(updated?.seatsAvailable).toBe(6);

      expect(
        await bookings().countDocuments({
          event: event._id,
          status: "confirmed",
        }),
      ).toBe(1);

      expect(
        await bookings().countDocuments({
          event: event._id,
          status: "cancelled",
        }),
      ).toBe(1);
    });

    it("preserves booking history during simultaneous cancellation and deletion", async () => {
      const event = await seedEvent();

      const original = await book(event.id, 3);

      expect(original.status).toBe(201);

      const [cancellationResponse, deletionResponse] = await Promise.all([
        cancel(original.body.booking.id),
        deleteEvent(event.id),
      ]);

      expect(cancellationResponse.status).toBe(200);
      expect([200, 409]).toContain(deletionResponse.status);

      const stored = await bookings().findOne({
        _id: new mongoose.Types.ObjectId(original.body.booking.id),
      });

      expect(stored?.status).toBe("cancelled");
      expect(stored?.totalPrice).toBe(149700);
      expect(stored?.eventSnapshot.name).toBe(validEvent.name);

      const updated = await Event.findById(event.id);

      if (deletionResponse.status === 200) {
        expect(updated).toBeNull();
      } else {
        expect(updated?.seatsAvailable).toBe(10);
      }
    });

    it("maintains correct inventory under multiple simultaneous booking requests", async () => {
      const event = await seedEvent();

      const responses = await Promise.all(
        Array.from({ length: 8 }, () => book(event.id, 2)),
      );

      const successful = responses.filter(
        (response) => response.status === 201,
      );

      const rejected = responses.filter((response) => response.status === 409);

      expect(successful).toHaveLength(5);
      expect(rejected).toHaveLength(3);

      const updated = await Event.findById(event.id);

      expect(updated?.seatsAvailable).toBe(0);

      expect(
        await bookings().countDocuments({
          event: event._id,
          status: "confirmed",
          tickets: 2,
        }),
      ).toBe(5);

      expect(
        await bookings().countDocuments({
          event: event._id,
        }),
      ).toBe(5);
    });
  });
});
