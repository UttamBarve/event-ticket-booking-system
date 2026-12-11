import bcrypt from "bcrypt";

import { User } from "../models/user.model";
import type { RegisterInput } from "../validators/auth.validator";

const SALT_ROUNDS = 12;

export class DuplicateEmailError extends Error {
  constructor() {
    super("Email is already registered");
    this.name = "DuplicateEmailError";
  }
}

export async function registerUser(input: RegisterInput) {
  await User.init();

  const existingUser = await User.findOne({
    email: input.email,
  });

  if (existingUser) {
    throw new DuplicateEmailError();
  }

  const hashedPassword = await bcrypt.hash(input.password, SALT_ROUNDS);

  try {
    const user = await User.create({
      name: input.name,
      email: input.email,
      password: hashedPassword,
      role: "user",
    });

    return {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
    };
  } catch (error: unknown) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      throw new DuplicateEmailError();
    }

    throw error;
  }
}
