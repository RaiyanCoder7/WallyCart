import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import app from "../src/server";
import Product from "../src/models/Product";
import Order from "../src/models/Order";

const customer = {
  name: "Test Customer",
  email: "test@example.com",
  phone: "9876543210",
  address: "12 Test Street, Test City",
};

const createProduct = async (
  overrides: Partial<{ name: string; price: number; stock: number }> = {}
) =>
  Product.create({
    name: "Test Apple",
    category: "Fruits",
    price: 100,
    image: "/apple.jpg",
    offer: "",
    healthScore: 9,
    stock: 5,
    ...overrides,
  });

const placeOrder = (items: { productId: string; quantity: number }[]) =>
  request(app).post("/api/orders").send({ customer, items });

beforeAll(async () => {
  // Any non-health request makes the app connect to the test database.
  await request(app).get("/api/products");
});

afterAll(async () => {
  await Product.deleteMany({});
  await Order.deleteMany({});
});

beforeEach(async () => {
  await Product.deleteMany({});
  await Order.deleteMany({});
});

describe("order totals", () => {
  it("computes totals on the server and charges a delivery fee under 499", async () => {
    const product = await createProduct({ price: 100, stock: 5 });

    const res = await placeOrder([
      { productId: product._id.toString(), quantity: 2 },
    ]);

    expect(res.status).toBe(201);
    expect(res.body.data.subtotal).toBe(200);
    expect(res.body.data.deliveryFee).toBe(40);
    expect(res.body.data.totalAmount).toBe(240);
  });

  it("waives the delivery fee at 499 or more", async () => {
    const product = await createProduct({ price: 300, stock: 5 });

    const res = await placeOrder([
      { productId: product._id.toString(), quantity: 2 },
    ]);

    expect(res.status).toBe(201);
    expect(res.body.data.deliveryFee).toBe(0);
    expect(res.body.data.totalAmount).toBe(600);
  });

  it("rejects client-supplied prices", async () => {
    const product = await createProduct();

    const res = await request(app)
      .post("/api/orders")
      .send({
        customer,
        items: [{ productId: product._id.toString(), quantity: 1, price: 1 }],
      });

    expect(res.status).toBe(400);
  });
});

describe("order validation", () => {
  it("rejects an invalid phone number", async () => {
    const product = await createProduct();

    const res = await request(app)
      .post("/api/orders")
      .send({
        customer: { ...customer, phone: "12345" },
        items: [{ productId: product._id.toString(), quantity: 1 }],
      });

    expect(res.status).toBe(400);
  });

  it("rejects the same product twice in one order", async () => {
    const product = await createProduct();
    const id = product._id.toString();

    const res = await placeOrder([
      { productId: id, quantity: 1 },
      { productId: id, quantity: 1 },
    ]);

    expect(res.status).toBe(400);
  });

  it("returns 404 for a product that does not exist", async () => {
    const res = await placeOrder([
      { productId: "64b7f0c2a1b2c3d4e5f60718", quantity: 1 },
    ]);

    expect(res.status).toBe(404);
  });
});

describe("stock reservation", () => {
  it("reduces stock when an order is placed", async () => {
    const product = await createProduct({ stock: 5 });

    const res = await placeOrder([
      { productId: product._id.toString(), quantity: 2 },
    ]);

    expect(res.status).toBe(201);

    const updated = await Product.findById(product._id);
    expect(updated?.stock).toBe(3);
  });

  it("returns 409 and leaves stock unchanged when stock is insufficient", async () => {
    const product = await createProduct({ stock: 1 });

    const res = await placeOrder([
      { productId: product._id.toString(), quantity: 2 },
    ]);

    expect(res.status).toBe(409);
    expect(res.body.message).toContain("Not enough stock");

    const updated = await Product.findById(product._id);
    expect(updated?.stock).toBe(1);
    expect(await Order.countDocuments()).toBe(0);
  });

  it("rolls back stock already reserved when a later item fails", async () => {
    const plenty = await createProduct({ name: "Plenty", stock: 5 });
    const scarce = await createProduct({ name: "Scarce", stock: 1 });

    const res = await placeOrder([
      { productId: plenty._id.toString(), quantity: 2 },
      { productId: scarce._id.toString(), quantity: 2 },
    ]);

    expect(res.status).toBe(409);

    const plentyAfter = await Product.findById(plenty._id);
    const scarceAfter = await Product.findById(scarce._id);
    expect(plentyAfter?.stock).toBe(5);
    expect(scarceAfter?.stock).toBe(1);
  });

  it("never oversells: 20 parallel orders for 1 unit produce exactly 1 success", async () => {
    const product = await createProduct({ stock: 1 });
    const id = product._id.toString();

    const results = await Promise.all(
      Array.from({ length: 20 }, () =>
        placeOrder([{ productId: id, quantity: 1 }])
      )
    );

    const created = results.filter((r) => r.status === 201).length;
    const refused = results.filter((r) => r.status === 409).length;

    expect(created).toBe(1);
    expect(refused).toBe(19);

    const updated = await Product.findById(product._id);
    expect(updated?.stock).toBe(0);
    expect(await Order.countDocuments()).toBe(1);
  });
});

describe("order access token", () => {
  it("returns the order only with the correct token", async () => {
    const product = await createProduct();

    const created = await placeOrder([
      { productId: product._id.toString(), quantity: 1 },
    ]);

    const orderId = created.body.data._id as string;
    const token = created.body.accessToken as string;

    const ok = await request(app)
      .get(`/api/orders/${orderId}`)
      .set("x-order-access-token", token);

    expect(ok.status).toBe(200);
    expect(ok.body.data.accessTokenHash).toBeUndefined();

    const wrong = await request(app)
      .get(`/api/orders/${orderId}`)
      .set("x-order-access-token", "a".repeat(64));

    expect(wrong.status).toBe(404);
  });
});