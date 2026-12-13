import { Router } from "express";

import { getMyBookings } from "../controllers/booking.controller";

import { authenticate } from "../middlewares/auth.middleware";

export default function createBookingRoutes(jwtSecret?: string) {
  const router = Router();

  router.get("/me", authenticate(jwtSecret), getMyBookings);

  return router;
}
