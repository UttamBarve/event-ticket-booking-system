export interface EventFilters {
  name: string;
  venue: string;
  category: string;
  fromDate: string;
  toDate: string;
  minPrice: string;
  maxPrice: string;
}

function toPaise(value: string): number {
  const price = Number(value);
  const paise = Math.round(price * 100);

  if (!Number.isFinite(price) || price < 0 || !Number.isSafeInteger(paise)) {
    throw new Error("Enter a valid ticket price.");
  }

  return paise;
}

export function buildEventSearchPath(filters: EventFilters): string {
  const params = new URLSearchParams();

  const name = filters.name.trim();
  const venue = filters.venue.trim();
  const category = filters.category.trim();

  if (name) params.set("name", name);
  if (venue) params.set("venue", venue);
  if (category) params.set("category", category);

  if (filters.fromDate && filters.toDate && filters.fromDate > filters.toDate) {
    throw new Error("From date cannot be after to date.");
  }

  if (filters.fromDate) {
    params.set(
      "fromDate",
      new Date(`${filters.fromDate}T00:00:00`).toISOString(),
    );
  }

  if (filters.toDate) {
    params.set(
      "toDate",
      new Date(`${filters.toDate}T23:59:59.999`).toISOString(),
    );
  }

  const minPrice = filters.minPrice.trim() ? toPaise(filters.minPrice) : null;

  const maxPrice = filters.maxPrice.trim() ? toPaise(filters.maxPrice) : null;

  if (minPrice !== null && maxPrice !== null && minPrice > maxPrice) {
    throw new Error("Minimum price cannot exceed maximum price.");
  }

  if (minPrice !== null) {
    params.set("minPrice", String(minPrice));
  }

  if (maxPrice !== null) {
    params.set("maxPrice", String(maxPrice));
  }

  const query = params.toString();

  return query ? `/events/search?${query}` : "/events";
}
