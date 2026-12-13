import type { Event } from "../types/event";
import { formatCurrency, formatDateTime } from "../utils/format";

interface EventCardProps {
  event: Event;
  onBook: (event: Event) => void;
}

export default function EventCard({ event, onBook }: EventCardProps) {
  const isSoldOut = event.seatsAvailable === 0;

  return (
    <article
      aria-label={event.name}
      className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-md"
    >
      <div className="flex h-32 items-center justify-center bg-gradient-to-br from-indigo-600 to-violet-500">
        <span className="text-2xl font-semibold text-white">
          {event.category}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <span className="text-xs font-medium text-slate-500">
          {event.eventCode}
        </span>

        <h3 className="mt-3 text-xl font-bold text-slate-900">{event.name}</h3>

        <dl className="mt-4 space-y-3 text-sm">
          <div>
            <dt className="text-slate-500">Venue</dt>
            <dd className="font-medium text-slate-700">{event.venue}</dd>
          </div>

          <div>
            <dt className="text-slate-500">Date and time</dt>
            <dd className="font-medium text-slate-700">
              <time dateTime={event.dateTime}>
                {formatDateTime(event.dateTime)}
              </time>
            </dd>
          </div>
        </dl>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <div>
            <p className="text-xs text-slate-500">Price per ticket</p>

            <p className="text-xl font-bold text-slate-900">
              {formatCurrency(event.ticketPrice)}
            </p>
          </div>

          <span
            className={`rounded-full px-3 py-1 text-xs font-medium ${
              isSoldOut
                ? "bg-red-50 text-red-700"
                : "bg-green-50 text-green-700"
            }`}
          >
            {isSoldOut ? "Sold out" : `${event.seatsAvailable} seats available`}
          </span>
        </div>

        <button
          type="button"
          disabled={isSoldOut}
          onClick={() => onBook(event)}
          className="mt-5 w-full rounded-lg bg-indigo-600 px-4 py-3 font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          Book Tickets
        </button>
      </div>
    </article>
  );
}
