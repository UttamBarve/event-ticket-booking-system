import express from "express";
import cors from "cors";

import authRoutes from "./routes/auth.routes";

export function createApp(clientOrigin = "http://localhost:5173") {
  const app = express();

  app.disable("x-powered-by");

  app.use(
    cors({
      origin: clientOrigin,
    }),
  );

  app.use(express.json());

  app.use("/api/auth", authRoutes);

  return app;
}
