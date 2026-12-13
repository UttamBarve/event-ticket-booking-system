import { Router } from "express";

import { create } from "../controllers/event.controller";

import { authenticate } from "../middlewares/auth.middleware";

import { authorize } from "../middlewares/authorize.middleware";

export default function createEventRoutes(jwtSecret?: string) {
  const router = Router();

  router.post("/", authenticate(jwtSecret), authorize("admin"), create);

  return router;
}
