import { z } from "zod";

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().max(65535).default(5000),

  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),

  MONGODB_URI: z.string().min(1),

  JWT_SECRET: z.string().min(32),

  CLIENT_ORIGIN: z.string().url().default("http://localhost:5173"),
});

export function loadEnv() {
  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    const invalidFields = result.error.issues
      .map((issue) => issue.path.join("."))
      .join(", ");

    throw new Error(`Invalid environment configuration: ${invalidFields}`);
  }

  return result.data;
}
