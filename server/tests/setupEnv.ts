import bcrypt from "bcryptjs";

process.env.NODE_ENV = "test";
process.env.SESSION_SECRET = "test-session-secret-".padEnd(64, "x");
process.env.ORDER_ADMIN_SECRET = "test-order-admin-secret";
process.env.ADMIN_EMAIL = "admin@example.com";
process.env.ADMIN_PASSWORD_HASH = bcrypt.hashSync("test-admin-password", 4);

// Safety: tests must only ever talk to the local in-memory database.
const uri = process.env.MONGODB_URI ?? "";

if (!uri.startsWith("mongodb://127.0.0.1")) {
  throw new Error(
    "Refusing to run tests: MONGODB_URI is not the local in-memory database."
  );
}