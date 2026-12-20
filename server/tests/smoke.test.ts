import request from "supertest";
import { describe, expect, it } from "vitest";
import app from "../src/server";

describe("API smoke test", () => {
  it("GET /api/health returns success", async () => {
    const res = await request(app).get("/api/health");

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it("GET /api/products returns a paginated list", async () => {
    const res = await request(app).get("/api/products");

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.pagination.page).toBe(1);
  });
});