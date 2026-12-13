import "dotenv/config";
import { createApp } from "./app";
import { loadEnv } from "./config/env";
import { connectDatabase } from "./config/database";

async function startServer(): Promise<void> {
  const env = loadEnv();

  await connectDatabase(env.MONGODB_URI);

  console.log("MongoDB connected successfully");

  const app = createApp(env.CLIENT_ORIGIN, env.JWT_SECRET);

  app.listen(env.PORT, () => {
    console.log(`Server running on port ${env.PORT}`);
  });
}

startServer().catch(() => {
  console.error("Failed to start the application");
  process.exitCode = 1;
});
