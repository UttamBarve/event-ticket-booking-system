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
  dateTime: "2099-01-15T12:30:00.000Z",
  ticketPrice: 49900,
  seatsAvailable: 100,
  createdAt: "2026-12-13T10:00:00.000Z",
  updatedAt: "2026-12-13T10:00:00.000Z",
};

function renderPage() {
  return render(
    <AuthContext.Provider
      value={{
        user: {
          id: "admin-1",
          name: "Administrator",
          email: "admin@example.com",
          role: "admin",
        },
        login: vi.fn(),
        logout: vi.fn(),
        request: requestMock,
      }}
    >
      <MemoryRouter initialEntries={["/admin"]}>
        <App />
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

function click(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}

function change(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), {
    target: { value },
  });
}

async function getEventCard() {
  return screen.findByRole("article", {
    name: "Music Festival",
  });
}

async function openAction(name: string) {
  const card = await getEventCard();

  fireEvent.click(within(card).getByRole("button", { name }));
}

describe("Admin dashboard", () => {
  beforeEach(() => {
    requestMock.mockReset();
    requestMock.mockResolvedValue({ events: [event] });
  });

  it("displays loading state", () => {
    requestMock.mockImplementation(() => new Promise(() => {}));

    renderPage();

    expect(screen.getByRole("status")).toHaveTextContent("Loading events...");
  });

  it("displays events and management controls", async () => {
    renderPage();

    const card = await getEventCard();

    expect(requestMock).toHaveBeenCalledWith("/events", expect.any(Object));

    expect(within(card).getByText("EVT001")).toBeInTheDocument();
    expect(within(card).getByText("100 seats available")).toBeInTheDocument();

    for (const name of ["Edit", "Delete", "Add Seats"]) {
      expect(within(card).getByRole("button", { name })).toBeInTheDocument();
    }
  });

  it("displays an empty events list", async () => {
    requestMock.mockResolvedValue({ events: [] });

    renderPage();

    expect(await screen.findByText("No events to manage.")).toBeInTheDocument();
  });

  it("creates an event and refreshes the list", async () => {
    renderPage();
    await getEventCard();

    click("Create Event");

    change("Event code", "EVT002");
    change("Event name", "Tech Conference");
    change("Venue", "Pune");
    change("Category", "Technology");
    change("Date and time", "2099-02-01T18:00");
    change("Ticket price", "500.50");
    change("Initial seats", "200");

    requestMock
      .mockResolvedValueOnce({
        message: "Event created successfully",
      })
      .mockResolvedValueOnce({
        events: [event, { ...event, id: "event-2", name: "Tech Conference" }],
      });

    click("Save Event");

    expect(requestMock).toHaveBeenCalledWith(
      "/events",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          eventCode: "EVT002",
          name: "Tech Conference",
          venue: "Pune",
          category: "Technology",
          dateTime: new Date("2099-02-01T18:00").toISOString(),
          ticketPrice: 50050,
          seatsAvailable: 200,
        }),
      }),
    );

    expect(
      await screen.findByText("Event created successfully"),
    ).toBeInTheDocument();

    expect(
      await screen.findByRole("article", {
        name: "Tech Conference",
      }),
    ).toBeInTheDocument();
  });

  it("updates event details without modifying seats", async () => {
    renderPage();
    await openAction("Edit");

    expect(screen.getByLabelText("Event name")).toHaveValue("Music Festival");

    expect(screen.queryByLabelText("Initial seats")).not.toBeInTheDocument();

    change("Event name", "Updated Festival");

    requestMock
      .mockResolvedValueOnce({
        message: "Event updated successfully",
      })
      .mockResolvedValueOnce({
        events: [{ ...event, name: "Updated Festival" }],
      });

    click("Save Changes");

    expect(requestMock).toHaveBeenCalledWith(
      "/events/event-1",
      expect.objectContaining({
        method: "PUT",
        body: JSON.stringify({ name: "Updated Festival" }),
      }),
    );

    expect(
      await screen.findByRole("article", {
        name: "Updated Festival",
      }),
    ).toBeInTheDocument();
  });

  it("adds seats using the dedicated endpoint", async () => {
    renderPage();
    await openAction("Add Seats");

    change("Seats to add", "50");

    requestMock
      .mockResolvedValueOnce({
        message: "Seats added successfully",
      })
      .mockResolvedValueOnce({
        events: [{ ...event, seatsAvailable: 150 }],
      });

    click("Confirm Add Seats");

    expect(requestMock).toHaveBeenCalledWith(
      "/events/event-1/add-seats",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ seats: 50 }),
      }),
    );

    expect(await screen.findByText("150 seats available")).toBeInTheDocument();
  });

  it("rejects invalid seat quantities", async () => {
    renderPage();
    await openAction("Add Seats");

    change("Seats to add", "0");
    click("Confirm Add Seats");

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Enter a positive whole number of seats.",
    );

    expect(requestMock).toHaveBeenCalledTimes(1);
  });

  it("deletes events only after confirmation", async () => {
    renderPage();
    await openAction("Delete");

    click("Cancel");
    expect(requestMock).toHaveBeenCalledTimes(1);

    await openAction("Delete");

    requestMock
      .mockResolvedValueOnce({
        message: "Event deleted successfully",
      })
      .mockResolvedValueOnce({ events: [] });

    click("Confirm Delete");

    expect(requestMock).toHaveBeenCalledWith(
      "/events/event-1",
      expect.objectContaining({ method: "DELETE" }),
    );

    expect(await screen.findByText("No events to manage.")).toBeInTheDocument();
  });

  it("displays deletion conflicts", async () => {
    renderPage();
    await openAction("Delete");

    requestMock.mockRejectedValueOnce(
      new ApiError(409, "Event has confirmed bookings"),
    );

    click("Confirm Delete");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Event has confirmed bookings",
    );

    expect(await getEventCard()).toBeInTheDocument();
  });

  it("retries failed event requests", async () => {
    requestMock
      .mockRejectedValueOnce(new ApiError(500, "Unable to load events"))
      .mockResolvedValueOnce({ events: [event] });

    renderPage();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Unable to load events",
    );

    click("Retry");

    expect(await getEventCard()).toBeInTheDocument();
  });

  it("prevents duplicate submissions", async () => {
    renderPage();
    await openAction("Add Seats");

    change("Seats to add", "10");

    requestMock.mockImplementationOnce(() => new Promise(() => {}));

    click("Confirm Add Seats");

    const button = screen.getByRole("button", {
      name: "Saving...",
    });

    expect(button).toBeDisabled();

    fireEvent.click(button);

    expect(requestMock).toHaveBeenCalledTimes(2);
  });
});
