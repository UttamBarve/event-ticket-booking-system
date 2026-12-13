import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthContext } from "../src/context/auth-context";
import EventsPage from "../src/pages/EventsPage";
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

function renderPage() {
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
      <EventsPage />
    </AuthContext.Provider>,
  );
}

async function openBooking() {
  const card = await screen.findByRole("article", {
    name: "Music Festival",
  });

  fireEvent.click(within(card).getByRole("button", { name: "Book Tickets" }));

  return screen.getByRole("dialog", { name: "Book Tickets" });
}

function changeQuantity(quantity: string) {
  fireEvent.change(screen.getByLabelText("Ticket quantity"), {
    target: { value: quantity },
  });
}

function confirmBooking() {
  fireEvent.click(screen.getByRole("button", { name: "Confirm Booking" }));
}

describe("Ticket booking", () => {
  beforeEach(() => {
    requestMock.mockReset();
    requestMock.mockResolvedValue({ events: [event] });
  });

  it("opens the booking modal and calculates the total", async () => {
    renderPage();

    const dialog = await openBooking();

    expect(within(dialog).getByLabelText("Ticket quantity")).toHaveValue(1);

    changeQuantity("2");

    expect(within(dialog).getByText("₹998.00")).toBeInTheDocument();
  });

  it("disables booking for sold-out events", async () => {
    requestMock.mockResolvedValue({
      events: [{ ...event, seatsAvailable: 0 }],
    });

    renderPage();

    const card = await screen.findByRole("article", {
      name: "Music Festival",
    });

    expect(
      within(card).getByRole("button", { name: "Book Tickets" }),
    ).toBeDisabled();
  });

  it.each(["0", "1.5", "101"])(
    "rejects invalid ticket quantity %s",
    async (quantity) => {
      renderPage();

      const dialog = await openBooking();

      changeQuantity(quantity);
      confirmBooking();

      expect(within(dialog).getByRole("alert")).toHaveTextContent(
        "Enter a whole number between 1 and 100.",
      );

      expect(requestMock).toHaveBeenCalledTimes(1);
    },
  );

  it("books tickets and refreshes available seats", async () => {
    renderPage();
    await openBooking();

    requestMock
      .mockResolvedValueOnce({
        message: "Tickets booked successfully",
        booking: {
          id: "booking-1",
          tickets: 2,
          totalPrice: 99800,
          status: "confirmed",
        },
      })
      .mockResolvedValueOnce({
        events: [{ ...event, seatsAvailable: 98 }],
      });

    changeQuantity("2");
    confirmBooking();

    expect(requestMock).toHaveBeenCalledWith(
      "/events/event-1/book",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ tickets: 2 }),
      }),
    );

    expect(
      await screen.findByText("Tickets booked successfully"),
    ).toBeInTheDocument();

    expect(await screen.findByText("98 seats available")).toBeInTheDocument();

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    expect(requestMock).toHaveBeenLastCalledWith("/events", expect.any(Object));
  });

  it("displays booking conflicts from the backend", async () => {
    renderPage();

    const dialog = await openBooking();

    requestMock.mockRejectedValueOnce(
      new ApiError(409, "Insufficient available seats"),
    );

    confirmBooking();

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Insufficient available seats",
    );

    expect(dialog).toBeInTheDocument();
  });

  it("prevents duplicate submissions while booking", async () => {
    renderPage();
    await openBooking();

    requestMock.mockImplementationOnce(() => new Promise(() => {}));

    confirmBooking();

    const button = screen.getByRole("button", {
      name: "Booking...",
    });

    expect(button).toBeDisabled();

    fireEvent.click(button);

    expect(requestMock).toHaveBeenCalledTimes(2);
  });

  it("closes the modal without booking when cancelled", async () => {
    renderPage();
    await openBooking();

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(requestMock).toHaveBeenCalledTimes(1);
  });
});
