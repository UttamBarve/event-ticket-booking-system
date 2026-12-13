import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import BookingCard from "../components/BookingCard";
import { useAuth } from "../context/auth-context";
import type {
  Booking,
  BookingResponse,
  BookingsResponse,
} from "../types/booking";
import { getFormError } from "../utils/form-error";

type BookingsState =
  | { status: "loading" }
  | { status: "success"; bookings: Booking[] }
  | { status: "error"; message: string };

export default function MyBookingsPage() {
  const { request } = useAuth();

  const [state, setState] = useState<BookingsState>({
    status: "loading",
  });

  const [retryCount, setRetryCount] = useState(0);
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadBookings() {
      try {
        const response = await request<BookingsResponse>("/bookings/me", {
          signal: controller.signal,
        });

        if (!Array.isArray(response.bookings)) {
          throw new Error("Invalid bookings response");
        }

        if (active) {
          setState({
            status: "success",
            bookings: response.bookings,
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

    void loadBookings();

    return () => {
      active = false;
      controller.abort();
    };
  }, [request, retryCount]);

  function retry() {
    setState({ status: "loading" });
    setRetryCount((current) => current + 1);
  }

  async function cancelBooking(bookingId: string) {
    setSuccessMessage("");

    const response = await request<BookingResponse>(
      `/bookings/${bookingId}/cancel`,
      {
        method: "POST",
      },
    );

    setState((current) => {
      if (current.status !== "success") {
        return current;
      }

      return {
        status: "success",
        bookings: current.bookings.map((booking) =>
          booking.id === bookingId ? response.booking : booking,
        ),
      };
    });

    setSuccessMessage(response.message);
  }

  return (
    <section>
      <div className="mb-8">
        <h2 className="text-3xl font-bold text-slate-900">My Bookings</h2>

        <p className="mt-2 text-slate-500">
          View your booking history and manage your reserved tickets.
        </p>
      </div>

      {successMessage && (
        <div className="mb-6 flex items-center justify-between gap-4 rounded-xl border border-green-200 bg-green-50 p-4">
          <p role="status" className="font-medium text-green-700">
            {successMessage}
          </p>

          <button
            type="button"
            onClick={() => setSuccessMessage("")}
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
          Loading bookings...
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
        (state.bookings.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <p className="font-medium text-slate-700">
              You have no bookings yet.
            </p>

            <p className="mt-2 text-sm text-slate-500">
              Explore upcoming events and reserve your tickets.
            </p>

            <Link
              to="/events"
              className="mt-5 inline-block rounded-lg bg-indigo-600 px-5 py-3 text-sm font-medium text-white hover:bg-indigo-700"
            >
              Browse Events
            </Link>
          </div>
        ) : (
          <>
            <p className="mb-4 text-sm text-slate-500">
              {state.bookings.length}{" "}
              {state.bookings.length === 1 ? "booking" : "bookings"}
            </p>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {state.bookings.map((booking) => (
                <BookingCard
                  key={booking.id}
                  booking={booking}
                  onCancel={cancelBooking}
                />
              ))}
            </div>
          </>
        ))}
    </section>
  );
}
