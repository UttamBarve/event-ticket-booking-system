import { Router } from "express";

import {
  create,
  getUpcoming,
  update,
  remove,
  search,
  addSeats,
} from "../controllers/event.controller";

import { book } from "../controllers/booking.controller";

import { authenticate } from "../middlewares/auth.middleware";
import { authorize } from "../middlewares/authorize.middleware";

export default function createEventRoutes(jwtSecret?: string) {
  const router = Router();

  router.get("/", authenticate(jwtSecret), getUpcoming);

  router.get("/search", authenticate(jwtSecret), search);

  router.post("/", authenticate(jwtSecret), authorize("admin"), create);

  router.put("/:id", authenticate(jwtSecret), authorize("admin"), update);

  router.delete("/:id", authenticate(jwtSecret), authorize("admin"), remove);

  router.post("/:id/book", authenticate(jwtSecret), book);

  router.post(
    "/:id/add-seats",
    authenticate(jwtSecret),
    authorize("admin"),
    addSeats,
  );

  return router;
}
