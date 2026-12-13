import { useState } from "react";
import type { FormEvent } from "react";
import { buildEventSearchPath } from "../utils/event-filters";

interface EventFiltersProps {
  onApply: (path: string) => void;
}

const fields = [
  {
    name: "name",
    label: "Event name",
    type: "text",
    placeholder: "Search events",
  },
  {
    name: "venue",
    label: "Venue",
    type: "text",
    placeholder: "Enter venue",
  },
  {
    name: "category",
    label: "Category",
    type: "text",
    placeholder: "Music, Sports, Tech...",
  },
  {
    name: "fromDate",
    label: "From date",
    type: "date",
  },
  {
    name: "toDate",
    label: "To date",
    type: "date",
  },
  {
    name: "minPrice",
    label: "Minimum price",
    type: "number",
    placeholder: "₹0",
  },
  {
    name: "maxPrice",
    label: "Maximum price",
    type: "number",
    placeholder: "₹1000",
  },
] as const;

export default function EventFilters({ onApply }: EventFiltersProps) {
  const [error, setError] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const data = new FormData(event.currentTarget);

    setError("");

    try {
      const path = buildEventSearchPath({
        name: String(data.get("name") ?? ""),
        venue: String(data.get("venue") ?? ""),
        category: String(data.get("category") ?? ""),
        fromDate: String(data.get("fromDate") ?? ""),
        toDate: String(data.get("toDate") ?? ""),
        minPrice: String(data.get("minPrice") ?? ""),
        maxPrice: String(data.get("maxPrice") ?? ""),
      });

      onApply(path);
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Invalid search filters.",
      );
    }
  }

  function handleReset() {
    setError("");
    onApply("/events");
  }

  return (
    <form
      onSubmit={handleSubmit}
      onReset={handleReset}
      className="mb-8 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <h3 className="mb-4 text-lg font-semibold">Search and Filters</h3>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {fields.map((field) => (
          <div key={field.name}>
            <label
              htmlFor={`filter-${field.name}`}
              className="mb-1 block text-sm font-medium text-slate-700"
            >
              {field.label}
            </label>

            <input
              id={`filter-${field.name}`}
              name={field.name}
              type={field.type}
              placeholder={
                "placeholder" in field ? field.placeholder : undefined
              }
              min={field.type === "number" ? 0 : undefined}
              step={field.type === "number" ? "0.01" : undefined}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        ))}
      </div>

      {error && (
        <p
          role="alert"
          className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </p>
      )}

      <div className="mt-5 flex flex-wrap gap-3">
        <button
          type="submit"
          className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          Search Events
        </button>

        <button
          type="reset"
          className="rounded-lg border border-slate-300 px-5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
        >
          Clear Filters
        </button>
      </div>
    </form>
  );
}
