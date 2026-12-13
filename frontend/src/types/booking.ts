import type { Event } from "./event";

export interface Booking {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  ticketPrice: number;
  totalPrice: number;
  status: "confirmed" | "cancelled";
  eventSnapshot: Pick<
    Event,
    "eventCode" | "name" | "venue" | "category" | "dateTime"
  >;
  createdAt: string;
  updatedAt: string;
}

export interface BookingResponse {
  message: string;
  booking: Booking;
}

export interface BookingsResponse {
  bookings: Booking[];
}
