import { z } from "zod";

export const createBookingSchema = z
  .object({
    tickets: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
  })
  .strict();

export type CreateBookingInput = z.infer<typeof createBookingSchema>;
