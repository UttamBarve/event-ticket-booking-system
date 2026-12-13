import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import AdminEventCard from "../components/AdminEventCard";
import AdminEventForm from "../components/AdminEventForm";
import { useAuth } from "../context/auth-context";
import type { Event, EventsResponse } from "../types/event";
import { getFormError } from "../utils/form-error";

type EventsState =
  | { status: "loading" }
  | { status: "success"; events: Event[] }
  | { status: "error"; message: string };

type AdminAction =
  { kind: "create" } | { kind: "edit" | "delete" | "seats"; event: Event };

export default function AdminPage() {
  const { request } = useAuth();

  const [state, setState] = useState<EventsState>({
    status: "loading",
  });

  const [action, setAction] = useState<AdminAction | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadEvents() {
      try {
        const response = await request<EventsResponse>("/events", {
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
  }, [request, retryCount]);

  function refreshEvents() {
    setState({ status: "loading" });
    setRetryCount((current) => current + 1);
  }

  function openAction(nextAction: AdminAction) {
    if (busy) return;

    setActionError("");
    setSuccessMessage("");
    setAction(nextAction);
  }

  function closeAction() {
    if (busy) return;

    setAction(null);
    setActionError("");
  }

  async function mutate(path: string, options: RequestInit) {
    if (busy) return;

    setBusy(true);
    setActionError("");
    setSuccessMessage("");

    try {
      const response = await request<{ message: string }>(path, options);

      setSuccessMessage(response.message);
      setAction(null);
      refreshEvents();
    } catch (error) {
      setActionError(getFormError(error));
    } finally {
      setBusy(false);
    }
  }

  function addSeats(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();

    if (busy || action?.kind !== "seats") return;

    const data = new FormData(formEvent.currentTarget);
    const seats = Number(data.get("seats"));

    if (!Number.isSafeInteger(seats) || seats < 1) {
      setActionError("Enter a positive whole number of seats.");
      return;
    }

    void mutate(`/events/${action.event.id}/add-seats`, {
      method: "POST",
      body: JSON.stringify({ seats }),
    });
  }

  return (
    <section>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold text-slate-900">Admin Dashboard</h2>

          <p className="mt-2 text-slate-500">
            Manage events, ticket prices and seat availability.
          </p>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={() => openAction({ kind: "create" })}
          className="rounded-lg bg-indigo-600 px-5 py-3 font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          Create Event
        </button>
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

      {action && (
        <section
          key={
            action.kind === "create"
              ? "create"
              : `${action.kind}-${action.event.id}`
          }
          className="mb-8 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <h3 className="mb-5 text-xl font-semibold">
            {action.kind === "create"
              ? "Create New Event"
              : action.kind === "edit"
                ? `Edit ${action.event.name}`
                : action.kind === "seats"
                  ? `Add Seats — ${action.event.name}`
                  : `Delete ${action.event.name}`}
          </h3>

          {actionError && (
            <p
              role="alert"
              className="mb-4 rounded-lg bg-red-50 p-3 text-red-700"
            >
              {actionError}
            </p>
          )}

          {(action.kind === "create" || action.kind === "edit") && (
            <AdminEventForm
              event={action.kind === "edit" ? action.event : undefined}
              busy={busy}
              onCancel={closeAction}
              onSubmit={(payload) => {
                if (action.kind === "create") {
                  void mutate("/events", {
                    method: "POST",
                    body: JSON.stringify(payload),
                  });
                } else {
                  void mutate(`/events/${action.event.id}`, {
                    method: "PUT",
                    body: JSON.stringify(payload),
                  });
                }
              }}
            />
          )}

          {action.kind === "seats" && (
            <form onSubmit={addSeats} noValidate className="space-y-4">
              <p className="text-sm text-slate-600">
                Current available seats: {action.event.seatsAvailable}
              </p>

              <div>
                <label
                  htmlFor="seats-to-add"
                  className="mb-1 block text-sm font-medium"
                >
                  Seats to add
                </label>

                <input
                  id="seats-to-add"
                  name="seats"
                  type="number"
                  min={1}
                  step={1}
                  disabled={busy}
                  required
                  className="w-full max-w-sm rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-lg bg-green-600 px-5 py-2 font-medium text-white hover:bg-green-700 disabled:opacity-50"
                >
                  {busy ? "Saving..." : "Confirm Add Seats"}
                </button>

                <button
                  type="button"
                  disabled={busy}
                  onClick={closeAction}
                  className="rounded-lg border border-slate-300 px-5 py-2 hover:bg-slate-100 disabled:opacity-50"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {action.kind === "delete" && (
            <div>
              <p className="text-sm text-slate-700">
                Are you sure you want to delete this event? This action cannot
                be undone.
              </p>

              <p className="mt-2 text-sm text-red-600">
                Events with confirmed bookings cannot be deleted.
              </p>

              <div className="mt-5 flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void mutate(`/events/${action.event.id}`, {
                      method: "DELETE",
                    })
                  }
                  className="rounded-lg bg-red-600 px-5 py-2 font-medium text-white hover:bg-red-700 disabled:opacity-50"
                >
                  {busy ? "Saving..." : "Confirm Delete"}
                </button>

                <button
                  type="button"
                  disabled={busy}
                  onClick={closeAction}
                  className="rounded-lg border border-slate-300 px-5 py-2 hover:bg-slate-100 disabled:opacity-50"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </section>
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
            disabled={busy}
            onClick={refreshEvents}
            className="mt-4 rounded-lg bg-red-600 px-4 py-2 text-white"
          >
            Retry
          </button>
        </div>
      )}

      {state.status === "success" &&
        (state.events.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <p className="font-medium text-slate-700">No events to manage.</p>

            <p className="mt-2 text-sm text-slate-500">
              Create your first upcoming event.
            </p>
          </div>
        ) : (
          <>
            <p className="mb-4 text-sm text-slate-500">
              {state.events.length} upcoming events
            </p>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {state.events.map((event) => (
                <AdminEventCard
                  key={event.id}
                  event={event}
                  busy={busy}
                  onEdit={() => openAction({ kind: "edit", event })}
                  onDelete={() => openAction({ kind: "delete", event })}
                  onAddSeats={() => openAction({ kind: "seats", event })}
                />
              ))}
            </div>
          </>
        ))}
    </section>
  );
}
