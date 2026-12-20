import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import app from "../src/server";

describe("admin login rate limit", () => {
  beforeAll(() => {
    process.env.TEST_RATE_LIMIT = "on";
  });

  afterAll(() => {
    delete process.env.TEST_RATE_LIMIT;
  });

  it("blocks the sixth failed login attempt within the window", async () => {
    const attempt = () =>
      request(app)
        .post("/api/admin/login")
        .send({ email: "admin@example.com", password: "wrong-password" });

    for (let i = 0; i < 5; i++) {
      const res = await attempt();
      expect(res.status).toBe(401);
    }

    const blocked = await attempt();
    expect(blocked.status).toBe(429);
  });
});