import bcrypt from "bcrypt";

import { User } from "../models/user.model";
import { registerSchema } from "../validators/auth.validator";

export async function seedAdmin(input: unknown): Promise<"created" | "exists"> {
  const validation = registerSchema.safeParse(input);

  if (!validation.success) {
    throw new Error("Invalid administrator credentials");
  }

  const { name, email, password } = validation.data;

  await User.init();

  const existingUser = await User.findOne({ email });

  if (existingUser) {
    if (existingUser.role !== "admin") {
      throw new Error("Email belongs to a regular user");
    }

    return "exists";
  }

  const hashedPassword = await bcrypt.hash(password, 12);

  await User.create({
    name,
    email,
    password: hashedPassword,
    role: "admin",
  });

  return "created";
}
