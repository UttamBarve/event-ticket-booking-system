import { useEffect, useState } from "react";
import BookingModal from "../components/BookingModal";
import EventCard from "../components/EventCard";
import EventFilters from "../components/EventFilters";
import { useAuth } from "../context/auth-context";
import type { BookingResponse } from "../types/booking";
import type { Event, EventsResponse } from "../types/event";
import { getFormError } from "../utils/form-error";

type EventsState =
  | { status: "loading" }
  | { status: "success"; events: Event[] }
  | { status: "error"; message: string };

export default function EventsPage() {
  const { request } = useAuth();

  const [state, setState] = useState<EventsState>({
    status: "loading",
  });

  const [requestPath, setRequestPath] = useState("/events");
  const [retryCount, setRetryCount] = useState(0);

  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);

  const [bookingMessage, setBookingMessage] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadEvents() {
      try {
        const response = await request<EventsResponse>(requestPath, {
          signal: controller.signal,
        });

        if (!Array.isArray(response.events)) {
          throw new Error("Invalid events response");
        }

        if (active) {
          setState({
            status: "success",
            events: response.events,
          });
        }
      } catch (error) {
        if (active) {
          setState({
            status: "error",
            message: getFormError(error),
          });
        }
      }
    }

    void loadEvents();

    return () => {
      active = false;
      controller.abort();
    };
  }, [request, requestPath, retryCount]);

  function retry() {
    setState({ status: "loading" });
    setRetryCount((current) => current + 1);
  }

  function applyFilters(path: string) {
    setRequestPath(path);
    retry();
  }

  function openBooking(event: Event) {
    setBookingMessage("");
    setSelectedEvent(event);
  }

  async function bookTickets(tickets: number) {
    if (!selectedEvent) return;

    const response = await request<BookingResponse>(
      `/events/${selectedEvent.id}/book`,
      {
        method: "POST",
        body: JSON.stringify({ tickets }),
      },
    );

    setBookingMessage(response.message);
    setSelectedEvent(null);

    retry();
  }

  return (
    <section>
      <div className="mb-8">
        <h2 className="text-3xl font-bold text-slate-900">Upcoming Events</h2>

        <p className="mt-2 text-slate-500">
          Discover upcoming events and find your next experience.
        </p>
      </div>

      <EventFilters onApply={applyFilters} />

      {bookingMessage && (
        <div className="mb-6 flex items-center justify-between gap-4 rounded-xl border border-green-200 bg-green-50 p-4">
          <p role="status" className="font-medium text-green-700">
            {bookingMessage}
          </p>

          <button
            type="button"
            onClick={() => setBookingMessage("")}
            className="text-sm text-green-700 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {state.status === "loading" && (
        <div
          role="status"
          className="rounded-xl border border-slate-200 bg-white p-12 text-center text-slate-500"
        >
          Loading events...
        </div>
      )}

      {state.status === "error" && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-6">
          <p role="alert" className="text-red-700">
            {state.message}
          </p>

          <button
            type="button"
            onClick={retry}
            className="mt-4 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
          >
            Retry
          </button>
        </div>
      )}

      {state.status === "success" &&
        (state.events.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <p className="font-medium text-slate-700">
              No upcoming events found.
            </p>

            <p className="mt-2 text-sm text-slate-500">
              Try adjusting your filters or check again later.
            </p>
          </div>
        ) : (
          <>
            <p className="mb-4 text-sm text-slate-500">
              {state.events.length}{" "}
              {state.events.length === 1 ? "event" : "events"} available
            </p>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {state.events.map((event) => (
                <EventCard key={event.id} event={event} onBook={openBooking} />
              ))}
            </div>
          </>
        ))}

      {selectedEvent && (
        <BookingModal
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
          onConfirm={bookTickets}
        />
      )}
    </section>
  );
}
