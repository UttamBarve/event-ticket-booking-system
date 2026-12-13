import { Router } from "express";

import { create, getUpcoming } from "../controllers/event.controller";

import { authenticate } from "../middlewares/auth.middleware";
import { authorize } from "../middlewares/authorize.middleware";

export default function createEventRoutes(jwtSecret?: string) {
  const router = Router();

  router.get("/", authenticate(jwtSecret), getUpcoming);

  router.post("/", authenticate(jwtSecret), authorize("admin"), create);

  return router;
}
