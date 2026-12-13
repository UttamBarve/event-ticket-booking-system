import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";

import bcrypt from "bcrypt";
import { MongoMemoryReplSet } from "mongodb-memory-server";

import { connectDatabase, disconnectDatabase } from "../../src/config/database";

import { User } from "../../src/models/user.model";
import { seedAdmin } from "../../src/services/admin.service";

describe("Admin provisioning", () => {
  let replicaSet: MongoMemoryReplSet | undefined;

  const credentials = {
    name: "Test Administrator",
    email: "admin@example.com",
    password: "test-admin-password",
  };

  beforeAll(async () => {
    replicaSet = await MongoMemoryReplSet.create({
      replSet: {
        count: 1,
        storageEngine: "wiredTiger",
      },
    });

    await connectDatabase(replicaSet.getUri("admin_seed_test"));

    await User.init();
  });

  beforeEach(async () => {
    await User.deleteMany({});
  });

  afterAll(async () => {
    try {
      await disconnectDatabase();
    } finally {
      await replicaSet?.stop();
    }
  });

  it("creates an administrator with a hashed password", async () => {
    const result = await seedAdmin(credentials);

    expect(result).toBe("created");

    const admin = await User.findOne({
      email: credentials.email,
    }).select("+password");

    expect(admin?.role).toBe("admin");
    expect(admin?.password).not.toBe(credentials.password);

    expect(await bcrypt.compare(credentials.password, admin!.password)).toBe(
      true,
    );
  });

  it("normalizes the administrator email", async () => {
    await seedAdmin({
      ...credentials,
      email: " ADMIN@EXAMPLE.COM ",
    });

    const admin = await User.findOne({
      email: "admin@example.com",
    });

    expect(admin?.role).toBe("admin");
  });

  it("does not duplicate or overwrite an existing administrator", async () => {
    await seedAdmin(credentials);

    const result = await seedAdmin({
      ...credentials,
      password: "different-password",
    });

    expect(result).toBe("exists");
    expect(await User.countDocuments()).toBe(1);

    const admin = await User.findOne({
      email: credentials.email,
    }).select("+password");

    expect(await bcrypt.compare(credentials.password, admin!.password)).toBe(
      true,
    );
  });

  it("does not promote an existing regular user", async () => {
    await User.create({
      ...credentials,
      password: await bcrypt.hash(credentials.password, 12),
      role: "user",
    });

    await expect(seedAdmin(credentials)).rejects.toThrow(
      "Email belongs to a regular user",
    );

    const user = await User.findOne({
      email: credentials.email,
    });

    expect(user?.role).toBe("user");
  });

  it.each([
    ["invalid email", { email: "invalid" }],
    ["short password", { password: "123" }],
    ["empty name", { name: "" }],
  ])("rejects %s", async (_label, overrides) => {
    await expect(
      seedAdmin({
        ...credentials,
        ...overrides,
      }),
    ).rejects.toThrow("Invalid administrator credentials");

    expect(await User.countDocuments()).toBe(0);
  });
});
