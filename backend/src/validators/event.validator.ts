import { z } from "zod";

export const createEventSchema = z
  .object({
    eventCode: z
      .string()
      .trim()
      .toUpperCase()
      .min(1, "Event code is required")
      .max(50),

    name: z.string().trim().min(1, "Event name is required").max(150),

    venue: z.string().trim().min(1, "Venue is required").max(200),

    category: z.string().trim().min(1, "Category is required").max(100),

    dateTime: z
      .string()
      .datetime({
        offset: true,
        message: "Invalid event date and time",
      })
      .refine(
        (value) => new Date(value).getTime() > Date.now(),
        "Event date must be in the future",
      )
      .transform((value) => new Date(value)),

    ticketPrice: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),

    seatsAvailable: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  })
  .strict();

export type CreateEventInput = z.infer<typeof createEventSchema>;
