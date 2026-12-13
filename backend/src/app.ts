import express from "express";
import cors from "cors";

import createAuthRoutes from "./routes/auth.routes";
import createEventRoutes from "./routes/event.routes";
import createBookingRoutes from "./routes/booking.routes";

export function createApp(
  clientOrigin = "http://localhost:5173",
  jwtSecret = process.env.JWT_SECRET,
) {
  const app = express();

  app.disable("x-powered-by");

  app.use(
    cors({
      origin: clientOrigin,
    }),
  );

  app.use(express.json());

  app.use("/api/auth", createAuthRoutes(jwtSecret));

  app.use("/api/events", createEventRoutes(jwtSecret));

  app.use("/api/bookings", createBookingRoutes(jwtSecret));

  return app;
}
