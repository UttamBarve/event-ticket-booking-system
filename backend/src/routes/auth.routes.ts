import { Router } from "express";

import { register, createLoginHandler } from "../controllers/auth.controller";

export default function createAuthRoutes(jwtSecret?: string) {
  const router = Router();

  router.post("/register", register);

  router.post("/login", createLoginHandler(jwtSecret));

  return router;
}
