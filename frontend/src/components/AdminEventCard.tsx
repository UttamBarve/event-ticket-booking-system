import type { Event } from "../types/event";
import { formatCurrency, formatDateTime } from "../utils/format";

interface AdminEventCardProps {
  event: Event;
  busy: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onAddSeats: () => void;
}

export default function AdminEventCard({
  event,
  busy,
  onEdit,
  onDelete,
  onAddSeats,
}: AdminEventCardProps) {
  return (
    <article
      aria-label={event.name}
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {event.eventCode}
          </p>

          <h3 className="mt-1 text-xl font-bold">{event.name}</h3>
        </div>

        <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700">
          {event.category}
        </span>
      </div>

      <div className="mt-4 space-y-2 text-sm text-slate-600">
        <p>{event.venue}</p>
        <p>{formatDateTime(event.dateTime)}</p>

        <p className="font-semibold text-slate-900">
          {formatCurrency(event.ticketPrice)}
        </p>

        <p className="font-medium text-green-700">
          {event.seatsAvailable} seats available
        </p>
      </div>

      <div className="mt-5 flex flex-wrap gap-3 border-t border-slate-200 pt-4">
        <button
          type="button"
          disabled={busy}
          onClick={onEdit}
          className="rounded-lg border border-indigo-200 px-4 py-2 text-sm font-medium text-indigo-700 hover:bg-indigo-50 disabled:opacity-50"
        >
          Edit
        </button>

        <button
          type="button"
          disabled={busy}
          onClick={onAddSeats}
          className="rounded-lg border border-green-200 px-4 py-2 text-sm font-medium text-green-700 hover:bg-green-50 disabled:opacity-50"
        >
          Add Seats
        </button>

        <button
          type="button"
          disabled={busy}
          onClick={onDelete}
          className="rounded-lg border border-red-200 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
        >
          Delete
        </button>
      </div>
    </article>
  );
}
