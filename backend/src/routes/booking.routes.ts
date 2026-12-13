import { Router } from "express";

import { getMyBookings, cancel } from "../controllers/booking.controller";

import { authenticate } from "../middlewares/auth.middleware";

export default function createBookingRoutes(jwtSecret?: string) {
  const router = Router();

  router.get("/me", authenticate(jwtSecret), getMyBookings);

  router.post("/:id/cancel", authenticate(jwtSecret), cancel);

  return router;
}
