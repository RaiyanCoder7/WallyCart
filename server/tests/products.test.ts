import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import app from "../src/server";
import Product from "../src/models/Product";
import { createProduct } from "./helpers";

beforeAll(async () => {
  await request(app).get("/api/products");
});

beforeEach(async () => {
  await Product.deleteMany({});
});

afterAll(async () => {
  await Product.deleteMany({});
});

describe("public product listing", () => {
  it("filters by search text, ignoring case", async () => {
    await createProduct({ name: "Green Apple" });
    await createProduct({ name: "Banana" });

    const res = await request(app).get("/api/products?search=APPLE");

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].name).toBe("Green Apple");
  });

  it("treats special characters in search as plain text, not a regex", async () => {
    await createProduct({ name: "Banana" });

    const res = await request(app).get("/api/products?search=(");

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });

  it("filters by category", async () => {
    await createProduct({ name: "Apple", category: "Fruits" });
    await createProduct({ name: "Milk", category: "Dairy" });

    const res = await request(app).get("/api/products?category=Dairy");

    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].name).toBe("Milk");
  });

  it("filters by price range", async () => {
    await createProduct({ name: "Cheap", price: 10 });
    await createProduct({ name: "Mid", price: 50 });
    await createProduct({ name: "Pricey", price: 500 });

    const res = await request(app).get("/api/products?minPrice=20&maxPrice=100");

    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].name).toBe("Mid");
  });

  it("rejects minPrice greater than maxPrice", async () => {
    const res = await request(app).get("/api/products?minPrice=100&maxPrice=10");

    expect(res.status).toBe(400);
  });

  it("sorts by price ascending", async () => {
    await createProduct({ name: "B", price: 50 });
    await createProduct({ name: "A", price: 10 });
    await createProduct({ name: "C", price: 30 });

    const res = await request(app).get("/api/products?sort=price_asc");

    const prices = res.body.data.map((p: { price: number }) => p.price);
    expect(prices).toEqual([10, 30, 50]);
  });

  it("paginates results", async () => {
    await createProduct({ name: "One" });
    await createProduct({ name: "Two" });
    await createProduct({ name: "Three" });

    const res = await request(app).get("/api/products?limit=2&page=2");

    expect(res.status).toBe(200);
    expect(res.body.pagination.total).toBe(3);
    expect(res.body.pagination.totalPages).toBe(2);
    expect(res.body.data).toHaveLength(1);
  });

  it("rejects invalid page and limit values", async () => {
    const badPage = await request(app).get("/api/products?page=0");
    const badLimit = await request(app).get("/api/products?limit=101");

    expect(badPage.status).toBe(400);
    expect(badLimit.status).toBe(400);
  });

  it("returns 400 for a malformed id and 404 for an unknown id", async () => {
    const bad = await request(app).get("/api/products/not-an-id");
    const missing = await request(app).get(
      "/api/products/64b7f0c2a1b2c3d4e5f60718"
    );

    expect(bad.status).toBe(400);
    expect(missing.status).toBe(404);
  });
});