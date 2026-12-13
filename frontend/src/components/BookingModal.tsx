import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { Event } from "../types/event";
import { formatCurrency, formatDateTime } from "../utils/format";
import { getFormError } from "../utils/form-error";

interface BookingModalProps {
  event: Event;
  onClose: () => void;
  onConfirm: (tickets: number) => Promise<void>;
}

export default function BookingModal({
  event,
  onClose,
  onConfirm,
}: BookingModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  const [quantity, setQuantity] = useState("1");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const tickets = Number(quantity);
  const totalPrice = event.ticketPrice * tickets;

  const isValidQuantity =
    Number.isSafeInteger(tickets) &&
    tickets >= 1 &&
    tickets <= event.seatsAvailable;

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) return;

    if (typeof dialog.showModal === "function") {
      dialog.showModal();
    } else {
      dialog.setAttribute("open", "");
    }

    return () => {
      if (dialog.open && typeof dialog.close === "function") {
        dialog.close();
      } else {
        dialog.removeAttribute("open");
      }
    };
  }, []);

  async function handleSubmit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();

    if (isSubmitting) return;

    setError("");

    if (!isValidQuantity) {
      setError(`Enter a whole number between 1 and ${event.seatsAvailable}.`);
      return;
    }

    if (!Number.isSafeInteger(totalPrice)) {
      setError("Booking total is too large.");
      return;
    }

    setIsSubmitting(true);

    try {
      await onConfirm(tickets);
    } catch (error) {
      setError(getFormError(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="booking-modal-title"
      onCancel={(event) => {
        event.preventDefault();

        if (!isSubmitting) {
          onClose();
        }
      }}
      className="fixed inset-0 m-auto max-h-[90vh] w-11/12 max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-xl backdrop:bg-slate-900/60"
    >
      <h2
        id="booking-modal-title"
        className="text-2xl font-bold text-slate-900"
      >
        Book Tickets
      </h2>

      <div className="mt-4 rounded-xl bg-slate-50 p-4">
        <h3 className="font-semibold">{event.name}</h3>

        <p className="mt-1 text-sm text-slate-600">{event.venue}</p>

        <p className="mt-1 text-sm text-slate-600">
          {formatDateTime(event.dateTime)}
        </p>

        <p className="mt-2 text-sm text-green-700">
          {event.seatsAvailable} seats available
        </p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-5">
        <div>
          <label
            htmlFor="ticket-quantity"
            className="mb-1 block text-sm font-medium"
          >
            Ticket quantity
          </label>

          <input
            id="ticket-quantity"
            type="number"
            min={1}
            max={event.seatsAvailable}
            step={1}
            value={quantity}
            disabled={isSubmitting}
            onChange={(event) => {
              setQuantity(event.target.value);
              setError("");
            }}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="space-y-3 border-y border-slate-200 py-4">
          <div className="flex justify-between text-sm">
            <span className="text-slate-500">Price per ticket</span>
            <span>{formatCurrency(event.ticketPrice)}</span>
          </div>

          <div className="flex justify-between font-semibold">
            <span>Total price</span>

            <span className="text-xl text-indigo-600">
              {isValidQuantity && Number.isSafeInteger(totalPrice)
                ? formatCurrency(totalPrice)
                : "—"}
            </span>
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
          >
            {error}
          </p>
        )}

        <div className="flex gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="flex-1 rounded-lg border border-slate-300 px-4 py-3 font-medium hover:bg-slate-100 disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={isSubmitting}
            className="flex-1 rounded-lg bg-indigo-600 px-4 py-3 font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? "Booking..." : "Confirm Booking"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
