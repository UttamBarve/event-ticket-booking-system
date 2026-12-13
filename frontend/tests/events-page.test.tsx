import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { AuthContext } from "../src/context/auth-context";
import { ApiError } from "../src/services/api";
import type { Event } from "../src/types/event";

const requestMock = vi.fn();

const event: Event = {
  id: "event-1",
  eventCode: "EVT001",
  name: "Music Festival",
  venue: "Mumbai",
  category: "Music",
  dateTime: "2027-01-15T12:30:00.000Z",
  ticketPrice: 49900,
  seatsAvailable: 100,
  createdAt: "2026-12-13T10:00:00.000Z",
  updatedAt: "2026-12-13T10:00:00.000Z",
};

function renderEvents() {
  return render(
    <AuthContext.Provider
      value={{
        user: {
          id: "user-1",
          name: "Example User",
          email: "user@example.com",
          role: "user",
        },
        login: vi.fn(),
        logout: vi.fn(),
        request: requestMock,
      }}
    >
      <MemoryRouter initialEntries={["/events"]}>
        <App />
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

describe("Events dashboard", () => {
  beforeEach(() => {
    requestMock.mockReset();
  });

  it("displays a loading state while fetching events", () => {
    requestMock.mockImplementation(() => new Promise(() => {}));

    renderEvents();

    expect(screen.getByRole("status")).toHaveTextContent("Loading events...");
  });

  it("fetches and displays upcoming events", async () => {
    requestMock.mockResolvedValue({ events: [event] });

    renderEvents();

    const card = await screen.findByRole("article", {
      name: "Music Festival",
    });

    expect(requestMock).toHaveBeenCalledWith("/events", expect.any(Object));

    expect(within(card).getByText("EVT001")).toBeInTheDocument();
    expect(within(card).getByText("Mumbai")).toBeInTheDocument();
    expect(within(card).getAllByText("Music").length).toBeGreaterThan(0);
    expect(within(card).getByText("₹499.00")).toBeInTheDocument();

    expect(within(card).getByText("100 seats available")).toBeInTheDocument();
  });

  it("displays multiple events", async () => {
    requestMock.mockResolvedValue({
      events: [
        event,
        {
          ...event,
          id: "event-2",
          eventCode: "EVT002",
          name: "Tech Conference",
        },
      ],
    });

    renderEvents();

    expect(await screen.findAllByRole("article")).toHaveLength(2);
  });

  it("displays an empty state when no events exist", async () => {
    requestMock.mockResolvedValue({ events: [] });

    renderEvents();

    expect(
      await screen.findByText("No upcoming events found."),
    ).toBeInTheDocument();
  });

  it("displays sold-out events", async () => {
    requestMock.mockResolvedValue({
      events: [{ ...event, seatsAvailable: 0 }],
    });

    renderEvents();

    const card = await screen.findByRole("article", {
      name: "Music Festival",
    });

    expect(within(card).getByText("Sold out")).toBeInTheDocument();
  });

  it("displays API errors", async () => {
    requestMock.mockRejectedValue(new ApiError(500, "Unable to load events"));

    renderEvents();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Unable to load events",
    );
  });

  it("retries a failed request", async () => {
    requestMock
      .mockRejectedValueOnce(new ApiError(500, "Unable to load events"))
      .mockResolvedValueOnce({ events: [event] });

    renderEvents();

    await screen.findByRole("alert");

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));

    expect(
      await screen.findByRole("article", {
        name: "Music Festival",
      }),
    ).toBeInTheDocument();

    expect(requestMock).toHaveBeenCalledTimes(2);
  });
});
