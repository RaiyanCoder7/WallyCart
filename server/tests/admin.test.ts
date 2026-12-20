import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import app from "../src/server";
import Product from "../src/models/Product";
import Order from "../src/models/Order";
import {
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  createProduct,
  loginAsAdmin,
  placeOrder,
} from "./helpers";

const validProduct = {
  name: "Test Banana",
  category: "Fruits",
  price: 45,
  image: "/banana.jpg",
  offer: "",
  healthScore: 8,
  stock: 10,
};

const fakeId = "64b7f0c2a1b2c3d4e5f60718";

beforeAll(async () => {
  await request(app).get("/api/products");
});

beforeEach(async () => {
  await Product.deleteMany({});
  await Order.deleteMany({});
});

afterAll(async () => {
  await Product.deleteMany({});
  await Order.deleteMany({});
});

describe("admin login and session", () => {
  it("logs in with correct credentials and sets an HttpOnly session cookie", async () => {
    const res = await request(app)
      .post("/api/admin/login")
      .send({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD });

    expect(res.status).toBe(200);

    const cookies = (res.headers["set-cookie"] ?? []) as string[];
    const sessionCookie = cookies.find((c) =>
      c.startsWith("wallycart_admin_session=")
    );

    expect(sessionCookie).toBeDefined();
    expect(sessionCookie).toContain("HttpOnly");
  });

  it("accepts the email in a different case", async () => {
    const res = await request(app)
      .post("/api/admin/login")
      .send({ email: "  ADMIN@Example.com ", password: ADMIN_PASSWORD });

    expect(res.status).toBe(200);
  });

  it("rejects a wrong password", async () => {
    const res = await request(app)
      .post("/api/admin/login")
      .send({ email: ADMIN_EMAIL, password: "wrong-password" });

    expect(res.status).toBe(401);
  });

  it("rejects a wrong email", async () => {
    const res = await request(app)
      .post("/api/admin/login")
      .send({ email: "someone@example.com", password: ADMIN_PASSWORD });

    expect(res.status).toBe(401);
  });

  it("returns 400 when email or password is missing", async () => {
    const res = await request(app)
      .post("/api/admin/login")
      .send({ email: ADMIN_EMAIL });

    expect(res.status).toBe(400);
  });

  it("reports no session before login and a session after login", async () => {
    const before = await request(app).get("/api/admin/session");
    expect(before.status).toBe(401);

    const agent = await loginAsAdmin();
    const after = await agent.get("/api/admin/session");

    expect(after.status).toBe(200);
    expect(after.body.authenticated).toBe(true);
  });

  it("ends the session on logout", async () => {
    const agent = await loginAsAdmin();

    const logout = await agent.post("/api/admin/logout");
    expect(logout.status).toBe(200);

    const after = await agent.get("/api/admin/session");
    expect(after.status).toBe(401);
  });
});

describe("admin-only routes reject requests without a session", () => {
  const cases: [string, string][] = [
    ["get", "/api/orders"],
    ["patch", `/api/orders/${fakeId}/status`],
    ["post", "/api/products"],
    ["put", `/api/products/${fakeId}`],
    ["patch", `/api/products/${fakeId}`],
    ["delete", `/api/products/${fakeId}`],
  ];

  it.each(cases)("%s %s", async (method, path) => {
    const res = await (
      request(app) as unknown as Record<
        string,
        (p: string) => request.Test
      >
    )[method](path);

      expect(res.status).toBe(401);
  });
});

describe("admin order list", () => {
  it("returns orders without exposing access token hashes", async () => {
    const product = await createProduct();
    await placeOrder([{ productId: product._id.toString(), quantity: 1 }]);

    const agent = await loginAsAdmin();
    const res = await agent.get("/api/orders");

    expect(res.status).toBe(200);
    expect(res.body.count).toBe(1);
    expect(res.body.data[0].accessTokenHash).toBeUndefined();
  });
});

describe("order status state machine", () => {
  const newOrderId = async () => {
    const product = await createProduct({ stock: 5 });
    const created = await placeOrder([
      { productId: product._id.toString(), quantity: 2 },
    ]);

    return {
      productId: product._id,
      orderId: created.body.data._id as string,
    };
  };

  it("rejects an invalid jump (pending to delivered) with 409", async () => {
    const agent = await loginAsAdmin();
    const { orderId } = await newOrderId();

    const res = await agent
      .patch(`/api/orders/${orderId}/status`)
      .send({ status: "delivered" });

    expect(res.status).toBe(409);
  });

  it("allows the full lifecycle and then locks the final status", async () => {
    const agent = await loginAsAdmin();
    const { orderId } = await newOrderId();

    for (const status of ["confirmed", "shipped", "delivered"]) {
      const res = await agent
        .patch(`/api/orders/${orderId}/status`)
        .send({ status });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe(status);
    }

    const back = await agent
      .patch(`/api/orders/${orderId}/status`)
      .send({ status: "pending" });

    expect(back.status).toBe(409);
  });

  it("rejects an unknown status with 400", async () => {
    const agent = await loginAsAdmin();
    const { orderId } = await newOrderId();

    const res = await agent
      .patch(`/api/orders/${orderId}/status`)
      .send({ status: "teleported" });

    expect(res.status).toBe(400);
  });

  it("rejects a malformed order id with 400", async () => {
    const agent = await loginAsAdmin();

    const res = await agent
      .patch("/api/orders/not-an-id/status")
      .send({ status: "confirmed" });

    expect(res.status).toBe(400);
  });

  it("restores stock when a pending order is cancelled, and only once", async () => {
    const agent = await loginAsAdmin();
    const { productId, orderId } = await newOrderId();

    expect((await Product.findById(productId))?.stock).toBe(3);

    const cancel = await agent
      .patch(`/api/orders/${orderId}/status`)
      .send({ status: "cancelled" });

    expect(cancel.status).toBe(200);
    expect((await Product.findById(productId))?.stock).toBe(5);

    const again = await agent
      .patch(`/api/orders/${orderId}/status`)
      .send({ status: "cancelled" });

    expect(again.status).toBe(409);
    expect((await Product.findById(productId))?.stock).toBe(5);
  });

  it("also restores stock when a confirmed order is cancelled", async () => {
    const agent = await loginAsAdmin();
    const { productId, orderId } = await newOrderId();

    await agent
      .patch(`/api/orders/${orderId}/status`)
      .send({ status: "confirmed" });

    const cancel = await agent
      .patch(`/api/orders/${orderId}/status`)
      .send({ status: "cancelled" });

    expect(cancel.status).toBe(200);
    expect((await Product.findById(productId))?.stock).toBe(5);
  });
});

describe("admin product management", () => {
  it("creates a product with stock", async () => {
    const agent = await loginAsAdmin();

    const res = await agent.post("/api/products").send(validProduct);

    expect(res.status).toBe(201);
    expect(res.body.data.stock).toBe(10);
  });

    it("keeps the existing offer when patching a different field", async () => {
    const agent = await loginAsAdmin();
    const product = await Product.create({
      name: "Offer Item",
      category: "Fruits",
      price: 100,
      image: "/apple.jpg",
      offer: "10% off",
      healthScore: 9,
      stock: 5,
    });

    const res = await agent
      .patch(`/api/products/${product._id}`)
      .send({ stock: 12 });

    expect(res.status).toBe(200);
    expect((await Product.findById(product._id))?.offer).toBe("10% off");
  });

  it("rejects a product with no stock value", async () => {
    const agent = await loginAsAdmin();
    const { stock: _stock, ...withoutStock } = validProduct;

    const res = await agent.post("/api/products").send(withoutStock);

    expect(res.status).toBe(400);
  });

  it("rejects negative or fractional stock", async () => {
    const agent = await loginAsAdmin();

    const negative = await agent
      .post("/api/products")
      .send({ ...validProduct, stock: -1 });
    const fractional = await agent
      .post("/api/products")
      .send({ ...validProduct, stock: 2.5 });

    expect(negative.status).toBe(400);
    expect(fractional.status).toBe(400);
  });

  it("patches only stock and leaves other fields unchanged", async () => {
    const agent = await loginAsAdmin();
    const product = await createProduct({ name: "Keep Me", stock: 5 });

    const res = await agent
      .patch(`/api/products/${product._id}`)
      .send({ stock: 12 });

    expect(res.status).toBe(200);
    expect(res.body.data.stock).toBe(12);
    expect(res.body.data.name).toBe("Keep Me");
  });

  it("rejects an empty patch", async () => {
    const agent = await loginAsAdmin();
    const product = await createProduct();

    const res = await agent.patch(`/api/products/${product._id}`).send({});

    expect(res.status).toBe(400);
  });

  it("deletes a product", async () => {
    const agent = await loginAsAdmin();
    const product = await createProduct();

    const del = await agent.delete(`/api/products/${product._id}`);
    expect(del.status).toBe(200);

    const get = await request(app).get(`/api/products/${product._id}`);
    expect(get.status).toBe(404);
  });
});