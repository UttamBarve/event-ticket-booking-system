import "dotenv/config";

import { loadEnv } from "../config/env";

import { connectDatabase, disconnectDatabase } from "../config/database";

import { seedAdmin } from "../services/admin.service";

async function main(): Promise<void> {
  const env = loadEnv();

  try {
    await connectDatabase(env.MONGODB_URI);

    const result = await seedAdmin({
      name: process.env.ADMIN_NAME,
      email: process.env.ADMIN_EMAIL,
      password: process.env.ADMIN_PASSWORD,
    });

    console.log(
      result === "created"
        ? "Administrator created successfully"
        : "Administrator already exists",
    );
  } finally {
    await disconnectDatabase();
  }
}

main().catch(() => {
  console.error(
    "Admin provisioning failed. Check credentials, database connection, and email availability.",
  );

  process.exitCode = 1;
});
