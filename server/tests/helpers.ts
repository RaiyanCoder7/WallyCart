import request from "supertest";
import app from "../src/server";
import Product from "../src/models/Product";

export const ADMIN_EMAIL = "admin@example.com";
export const ADMIN_PASSWORD = "test-admin-password";

export const customer = {
  name: "Test Customer",
  email: "test@example.com",
  phone: "9876543210",
  address: "12 Test Street, Test City",
};

export const createProduct = (
  overrides: Partial<{
    name: string;
    category: string;
    price: number;
    stock: number;
    healthScore: number;
  }> = {}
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

export const placeOrder = (
  items: { productId: string; quantity: number }[]
) => request(app).post("/api/orders").send({ customer, items });

export const loginAsAdmin = async () => {
  const agent = request.agent(app);

  const res = await agent
    .post("/api/admin/login")
    .send({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD });

  if (res.status !== 200) {
    throw new Error(`Admin test login failed with status ${res.status}`);
  }

  return agent;
};