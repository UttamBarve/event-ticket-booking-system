import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiRequest } from "../src/services/api";

describe("API client", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("VITE_API_URL", "http://localhost:5000/api");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("returns a successful JSON response", async () => {
    fetchMock.mockResolvedValue(Response.json({ events: [] }));

    await expect(apiRequest("/events")).resolves.toEqual({
      events: [],
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:5000/api/events",
      expect.any(Object),
    );
  });

  it("includes the authorization token", async () => {
    fetchMock.mockResolvedValue(Response.json({ events: [] }));

    await apiRequest("/events", { token: "test-token" });

    const options = fetchMock.mock.calls[0][1];
    const headers = new Headers(options.headers);

    expect(headers.get("Authorization")).toBe("Bearer test-token");
  });

  it("sends JSON request bodies", async () => {
    fetchMock.mockResolvedValue(
      Response.json({ message: "Created" }, { status: 201 }),
    );

    const body = JSON.stringify({ name: "Music Festival" });

    await apiRequest("/events", {
      method: "POST",
      body,
    });

    const options = fetchMock.mock.calls[0][1];

    expect(options.method).toBe("POST");
    expect(options.body).toBe(body);
    expect(new Headers(options.headers).get("Content-Type")).toBe(
      "application/json",
    );
  });

  it("preserves backend validation errors", async () => {
    fetchMock.mockResolvedValue(
      Response.json(
        {
          message: "Validation failed",
          errors: [{ field: "email", message: "Invalid email" }],
        },
        { status: 400 },
      ),
    );

    await expect(apiRequest("/auth/register")).rejects.toMatchObject({
      name: "ApiError",
      status: 400,
      message: "Validation failed",
      errors: [{ field: "email", message: "Invalid email" }],
    });
  });

  it("preserves authentication errors", async () => {
    fetchMock.mockResolvedValue(
      Response.json({ message: "Invalid credentials" }, { status: 401 }),
    );

    await expect(apiRequest("/auth/login")).rejects.toMatchObject({
      status: 401,
      message: "Invalid credentials",
    });
  });

  it("handles network failures", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));

    await expect(apiRequest("/events")).rejects.toMatchObject({
      status: 0,
      message: "Unable to connect to the server. Please try again.",
    });
  });

  it("handles non-JSON server errors", async () => {
    fetchMock.mockResolvedValue(new Response("Server error", { status: 500 }));

    await expect(apiRequest("/events")).rejects.toMatchObject({
      status: 500,
      message: "Request failed (500)",
    });
  });
});
