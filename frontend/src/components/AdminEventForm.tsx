import { useState } from "react";
import type { FormEvent } from "react";
import type { Event } from "../types/event";

type EventPayload = Partial<
  Pick<
    Event,
    | "eventCode"
    | "name"
    | "venue"
    | "category"
    | "dateTime"
    | "ticketPrice"
    | "seatsAvailable"
  >
>;

interface AdminEventFormProps {
  event?: Event;
  busy: boolean;
  onSubmit: (payload: EventPayload) => void;
  onCancel: () => void;
}

function toLocalDateTime(value: string): string {
  const date = new Date(value);

  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);

  return localDate.toISOString().slice(0, 16);
}

function toPaise(value: string): number {
  if (!/^\d+(\.\d{1,2})?$/.test(value)) {
    throw new Error("Enter a valid ticket price.");
  }

  const [whole, fraction = ""] = value.split(".");
  const paise = Number(whole + fraction.padEnd(2, "0"));

  if (!Number.isSafeInteger(paise)) {
    throw new Error("Enter a valid ticket price.");
  }

  return paise;
}

export default function AdminEventForm({
  event,
  busy,
  onSubmit,
  onCancel,
}: AdminEventFormProps) {
  const [error, setError] = useState("");

  const initial = {
    eventCode: event?.eventCode ?? "",
    name: event?.name ?? "",
    venue: event?.venue ?? "",
    category: event?.category ?? "",
    dateTime: event ? toLocalDateTime(event.dateTime) : "",
    ticketPrice: event
      ? `${Math.floor(event.ticketPrice / 100)}.${String(
          event.ticketPrice % 100,
        ).padStart(2, "0")}`
      : "",
  };

  const fields = [
    { name: "eventCode", label: "Event code", type: "text", maxLength: 50 },
    { name: "name", label: "Event name", type: "text", maxLength: 150 },
    { name: "venue", label: "Venue", type: "text", maxLength: 200 },
    { name: "category", label: "Category", type: "text", maxLength: 100 },
    { name: "dateTime", label: "Date and time", type: "datetime-local" },
    { name: "ticketPrice", label: "Ticket price", type: "number" },
  ] as const;

  const inputClass =
    "w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500";

  function handleSubmit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();

    if (busy) return;

    setError("");

    const data = new FormData(formEvent.currentTarget);

    const read = (name: string) => String(data.get(name) ?? "").trim();

    try {
      const eventCode = read("eventCode");
      const name = read("name");
      const venue = read("venue");
      const category = read("category");
      const dateTime = read("dateTime");
      const ticketPrice = toPaise(read("ticketPrice"));

      if (!eventCode || !name || !venue || !category || !dateTime) {
        throw new Error("All event fields are required.");
      }

      const dateChanged = !event || dateTime !== initial.dateTime;
      const date = new Date(dateTime);

      if (
        dateChanged &&
        (!Number.isFinite(date.getTime()) || date.getTime() <= Date.now())
      ) {
        throw new Error("Event date must be in the future.");
      }

      const payload: EventPayload = {
        ...(!event || eventCode !== event.eventCode ? { eventCode } : {}),
        ...(!event || name !== event.name ? { name } : {}),
        ...(!event || venue !== event.venue ? { venue } : {}),
        ...(!event || category !== event.category ? { category } : {}),
        ...(dateChanged ? { dateTime: date.toISOString() } : {}),
        ...(!event || ticketPrice !== event.ticketPrice ? { ticketPrice } : {}),
      };

      if (!event) {
        const seatsAvailable = Number(read("seatsAvailable"));

        if (!Number.isSafeInteger(seatsAvailable) || seatsAvailable < 1) {
          throw new Error("Enter a positive whole number of seats.");
        }

        payload.seatsAvailable = seatsAvailable;
      }

      if (Object.keys(payload).length === 0) {
        throw new Error("No changes to save.");
      }

      onSubmit(payload);
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Invalid event details.",
      );
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {fields.map((field) => (
          <div key={field.name}>
            <label
              htmlFor={`admin-${field.name}`}
              className="mb-1 block text-sm font-medium"
            >
              {field.label}
            </label>

            <input
              id={`admin-${field.name}`}
              name={field.name}
              type={field.type}
              defaultValue={initial[field.name]}
              maxLength={"maxLength" in field ? field.maxLength : undefined}
              min={field.type === "number" ? 0 : undefined}
              step={field.type === "number" ? "0.01" : undefined}
              disabled={busy}
              required
              className={inputClass}
            />

            {field.name === "ticketPrice" && (
              <p className="mt-1 text-xs text-slate-500">
                Enter the amount in rupees.
              </p>
            )}
          </div>
        ))}

        {!event && (
          <div>
            <label
              htmlFor="admin-seats"
              className="mb-1 block text-sm font-medium"
            >
              Initial seats
            </label>

            <input
              id="admin-seats"
              name="seatsAvailable"
              type="number"
              min={1}
              step={1}
              disabled={busy}
              required
              className={inputClass}
            />
          </div>
        )}
      </div>

      {error && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={busy}
          className="rounded-lg bg-indigo-600 px-5 py-2 font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {busy ? "Saving..." : event ? "Save Changes" : "Save Event"}
        </button>

        <button
          type="button"
          disabled={busy}
          onClick={onCancel}
          className="rounded-lg border border-slate-300 px-5 py-2 hover:bg-slate-100 disabled:opacity-50"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
