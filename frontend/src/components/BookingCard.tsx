import { useState } from "react";
import type { Booking } from "../types/booking";
import { formatCurrency, formatDateTime } from "../utils/format";
import { getFormError } from "../utils/form-error";

interface BookingCardProps {
  booking: Booking;
  onCancel: (bookingId: string) => Promise<void>;
}

export default function BookingCard({ booking, onCancel }: BookingCardProps) {
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  const event = booking.eventSnapshot;
  const isConfirmed = booking.status === "confirmed";

  async function cancelBooking() {
    if (isSubmitting || !isConfirmed) return;

    setError("");
    setIsSubmitting(true);

    try {
      await onCancel(booking.id);
      setShowConfirmation(false);
    } catch (error) {
      setError(getFormError(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <article
      aria-label={event.name}
      className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {event.eventCode}
          </p>

          <h3 className="mt-1 text-xl font-bold text-slate-900">
            {event.name}
          </h3>
        </div>

        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${
            isConfirmed
              ? "bg-green-50 text-green-700"
              : "bg-red-50 text-red-700"
          }`}
        >
          {isConfirmed ? "Confirmed" : "Cancelled"}
        </span>
      </div>

      <dl className="mt-5 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-slate-500">Venue</dt>
          <dd className="font-medium">{event.venue}</dd>
        </div>

        <div>
          <dt className="text-slate-500">Category</dt>
          <dd className="font-medium">{event.category}</dd>
        </div>

        <div>
          <dt className="text-slate-500">Event date</dt>
          <dd className="font-medium">
            <time dateTime={event.dateTime}>
              {formatDateTime(event.dateTime)}
            </time>
          </dd>
        </div>

        <div>
          <dt className="text-slate-500">Booked on</dt>
          <dd className="font-medium">{formatDateTime(booking.createdAt)}</dd>
        </div>

        <div>
          <dt className="text-slate-500">Ticket quantity</dt>
          <dd className="font-medium">
            {booking.tickets} {booking.tickets === 1 ? "ticket" : "tickets"}
          </dd>
        </div>

        <div>
          <dt className="text-slate-500">Price per ticket</dt>
          <dd className="font-medium">{formatCurrency(booking.ticketPrice)}</dd>
        </div>
      </dl>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-4">
        <div>
          <p className="text-xs text-slate-500">Total booking price</p>

          <p className="text-xl font-bold text-slate-900">
            {formatCurrency(booking.totalPrice)}
          </p>
        </div>

        {isConfirmed && !showConfirmation && (
          <button
            type="button"
            onClick={() => {
              setError("");
              setShowConfirmation(true);
            }}
            className="rounded-lg border border-red-200 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
          >
            Cancel Booking
          </button>
        )}
      </div>

      {isConfirmed && showConfirmation && (
        <div className="mt-5 rounded-lg border border-red-200 bg-red-50 p-4">
          <p className="text-sm font-medium text-red-800">
            Are you sure you want to cancel this booking?
          </p>

          <p className="mt-1 text-xs text-red-700">
            Your reserved seats will be released if cancellation is successful.
          </p>

          {error && (
            <p role="alert" className="mt-3 text-sm font-medium text-red-700">
              {error}
            </p>
          )}

          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => setShowConfirmation(false)}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium hover:bg-slate-100 disabled:opacity-50"
            >
              Keep Booking
            </button>

            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => void cancelBooking()}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
            >
              {isSubmitting ? "Cancelling..." : "Confirm Cancellation"}
            </button>
          </div>
        </div>
      )}
    </article>
  );
}
