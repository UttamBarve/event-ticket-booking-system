import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { AuthContext } from "../src/context/auth-context";
import { ApiError } from "../src/services/api";
import type { Booking } from "../src/types/booking";

const requestMock = vi.fn();

const booking: Booking = {
  id: "booking-1",
  userId: "user-1",
  eventId: "event-1",
  tickets: 2,
  ticketPrice: 49900,
  totalPrice: 99800,
  status: "confirmed",
  eventSnapshot: {
    eventCode: "EVT001",
    name: "Music Festival",
    venue: "Mumbai",
    category: "Music",
    dateTime: "2027-01-15T12:30:00.000Z",
  },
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
      <MemoryRouter initialEntries={["/bookings"]}>
        <App />
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

async function openCancellation() {
  const card = await screen.findByRole("article", {
    name: "Music Festival",
  });

  fireEvent.click(
    within(card).getByRole("button", {
      name: "Cancel Booking",
    }),
  );

  return card;
}

function confirmCancellation() {
  fireEvent.click(
    screen.getByRole("button", {
      name: "Confirm Cancellation",
    }),
  );
}

describe("My Bookings", () => {
  beforeEach(() => {
    requestMock.mockReset();
    requestMock.mockResolvedValue({
      bookings: [booking],
    });
  });

  it("displays a loading state", () => {
    requestMock.mockImplementation(() => new Promise(() => {}));

    renderPage();

    expect(screen.getByRole("status")).toHaveTextContent("Loading bookings...");
  });

  it("fetches and displays booking details", async () => {
    renderPage();

    const card = await screen.findByRole("article", {
      name: "Music Festival",
    });

    expect(requestMock).toHaveBeenCalledWith(
      "/bookings/me",
      expect.any(Object),
    );

    expect(within(card).getByText("EVT001")).toBeInTheDocument();
    expect(within(card).getByText("Mumbai")).toBeInTheDocument();
    expect(within(card).getByText("Music")).toBeInTheDocument();
    expect(within(card).getByText("2 tickets")).toBeInTheDocument();
    expect(within(card).getByText("₹499.00")).toBeInTheDocument();
    expect(within(card).getByText("₹998.00")).toBeInTheDocument();
    expect(within(card).getByText("Confirmed")).toBeInTheDocument();
  });

  it("displays an empty booking history", async () => {
    requestMock.mockResolvedValue({ bookings: [] });

    renderPage();

    expect(
      await screen.findByText("You have no bookings yet."),
    ).toBeInTheDocument();
  });

  it("displays cancelled bookings without a cancellation button", async () => {
    requestMock.mockResolvedValue({
      bookings: [{ ...booking, status: "cancelled" }],
    });

    renderPage();

    const card = await screen.findByRole("article", {
      name: "Music Festival",
    });

    expect(within(card).getByText("Cancelled")).toBeInTheDocument();

    expect(
      within(card).queryByRole("button", {
        name: "Cancel Booking",
      }),
    ).not.toBeInTheDocument();
  });

  it("allows users to dismiss cancellation confirmation", async () => {
    renderPage();

    const card = await openCancellation();

    expect(
      within(card).getByText("Are you sure you want to cancel this booking?"),
    ).toBeInTheDocument();

    fireEvent.click(
      within(card).getByRole("button", {
        name: "Keep Booking",
      }),
    );

    expect(
      within(card).queryByRole("button", {
        name: "Confirm Cancellation",
      }),
    ).not.toBeInTheDocument();

    expect(requestMock).toHaveBeenCalledTimes(1);
  });

  it("cancels a booking and updates its status", async () => {
    renderPage();

    const card = await openCancellation();

    requestMock.mockResolvedValueOnce({
      message: "Booking cancelled successfully",
      booking: {
        ...booking,
        status: "cancelled",
      },
    });

    confirmCancellation();

    expect(requestMock).toHaveBeenCalledWith(
      "/bookings/booking-1/cancel",
      expect.objectContaining({
        method: "POST",
      }),
    );

    expect(
      await screen.findByText("Booking cancelled successfully"),
    ).toBeInTheDocument();

    expect(within(card).getByText("Cancelled")).toBeInTheDocument();

    expect(
      within(card).queryByRole("button", {
        name: "Cancel Booking",
      }),
    ).not.toBeInTheDocument();
  });

  it("displays cancellation conflicts from the backend", async () => {
    renderPage();

    const card = await openCancellation();

    requestMock.mockRejectedValueOnce(
      new ApiError(409, "Cannot cancel a past event booking"),
    );

    confirmCancellation();

    expect(await within(card).findByRole("alert")).toHaveTextContent(
      "Cannot cancel a past event booking",
    );

    expect(within(card).getByText("Confirmed")).toBeInTheDocument();
  });

  it("prevents duplicate cancellation submissions", async () => {
    renderPage();
    await openCancellation();

    requestMock.mockImplementationOnce(() => new Promise(() => {}));

    confirmCancellation();

    const button = screen.getByRole("button", {
      name: "Cancelling...",
    });

    expect(button).toBeDisabled();

    fireEvent.click(button);

    expect(requestMock).toHaveBeenCalledTimes(2);
  });

  it("retries failed booking history requests", async () => {
    requestMock
      .mockRejectedValueOnce(new ApiError(500, "Unable to load bookings"))
      .mockResolvedValueOnce({ bookings: [booking] });

    renderPage();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Unable to load bookings",
    );

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));

    expect(
      await screen.findByRole("article", {
        name: "Music Festival",
      }),
    ).toBeInTheDocument();

    expect(requestMock).toHaveBeenCalledTimes(2);
  });
});
