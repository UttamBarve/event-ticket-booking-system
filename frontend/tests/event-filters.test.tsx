import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthContext } from "../src/context/auth-context";
import EventsPage from "../src/pages/EventsPage";

const requestMock = vi.fn();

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

function changeField(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), {
    target: { value },
  });
}

function search() {
  fireEvent.click(screen.getByRole("button", { name: "Search Events" }));
}

describe("Event search and filters", () => {
  beforeEach(() => {
    requestMock.mockReset();
    requestMock.mockResolvedValue({ events: [] });
  });

  it("searches events by name", async () => {
    renderPage();

    await screen.findByText("No upcoming events found.");

    changeField("Event name", "Music Festival");
    search();

    expect(requestMock).toHaveBeenLastCalledWith(
      "/events/search?name=Music+Festival",
      expect.any(Object),
    );

    await screen.findByText("No upcoming events found.");
  });

  it("combines name, venue and category filters", async () => {
    renderPage();

    await screen.findByText("No upcoming events found.");

    changeField("Event name", "Festival");
    changeField("Venue", "Mumbai");
    changeField("Category", "Music");
    search();

    expect(requestMock).toHaveBeenLastCalledWith(
      "/events/search?name=Festival&venue=Mumbai&category=Music",
      expect.any(Object),
    );

    await screen.findByText("No upcoming events found.");
  });

  it("converts price filters from rupees to paise", async () => {
    renderPage();

    await screen.findByText("No upcoming events found.");

    changeField("Minimum price", "100.50");
    changeField("Maximum price", "500");
    search();

    expect(requestMock).toHaveBeenLastCalledWith(
      "/events/search?minPrice=10050&maxPrice=50000",
      expect.any(Object),
    );

    await screen.findByText("No upcoming events found.");
  });

  it("converts date filters to inclusive ISO timestamps", async () => {
    renderPage();

    await screen.findByText("No upcoming events found.");

    changeField("From date", "2027-01-01");
    changeField("To date", "2027-01-31");
    search();

    const path = requestMock.mock.lastCall![0] as string;
    const params = new URLSearchParams(path.split("?")[1]);

    expect(params.get("fromDate")).toBe(
      new Date("2027-01-01T00:00:00").toISOString(),
    );

    expect(params.get("toDate")).toBe(
      new Date("2027-01-31T23:59:59.999").toISOString(),
    );

    await screen.findByText("No upcoming events found.");
  });

  it("rejects an invalid price range", async () => {
    renderPage();

    await screen.findByText("No upcoming events found.");

    changeField("Minimum price", "500");
    changeField("Maximum price", "100");
    search();

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Minimum price cannot exceed maximum price.",
    );

    expect(requestMock).toHaveBeenCalledTimes(1);
  });

  it("rejects an invalid date range", async () => {
    renderPage();

    await screen.findByText("No upcoming events found.");

    changeField("From date", "2027-01-31");
    changeField("To date", "2027-01-01");
    search();

    expect(screen.getByRole("alert")).toHaveTextContent(
      "From date cannot be after to date.",
    );

    expect(requestMock).toHaveBeenCalledTimes(1);
  });

  it("clears filters and reloads upcoming events", async () => {
    renderPage();

    await screen.findByText("No upcoming events found.");

    changeField("Event name", "Music");
    search();

    await screen.findByText("No upcoming events found.");

    fireEvent.click(screen.getByRole("button", { name: "Clear Filters" }));

    expect(screen.getByLabelText("Event name")).toHaveValue("");

    expect(requestMock).toHaveBeenLastCalledWith("/events", expect.any(Object));

    await screen.findByText("No upcoming events found.");
  });

  it("does not send empty filters", async () => {
    renderPage();

    await screen.findByText("No upcoming events found.");

    search();

    expect(requestMock).toHaveBeenLastCalledWith("/events", expect.any(Object));

    await screen.findByText("No upcoming events found.");
  });
});
