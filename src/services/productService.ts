
import type { ApiProduct, Product } from "../types";

const API_BASE_URL = "/api";

interface ProductsResponse {
  success: boolean;
  data: ApiProduct[];
}

export const getProducts = async (): Promise<Product[]> => {
    const response = await fetch(`${API_BASE_URL}/products?limit=100`);

  if (!response.ok) {
    throw new Error(`Failed to fetch products: ${response.status}`);
  }

  const result: ProductsResponse = await response.json();

  if (!result.success || !Array.isArray(result.data)) {
    throw new Error("Invalid products response from the API.");
  }

  return result.data.map((product) => ({
    id: product._id,
    name: product.name,
    category: product.category,
    price: product.price,
    image: product.image,
    offer: product.offer,
    healthScore: product.healthScore,
    stock: product.stock ?? 0,
  }));
};

export const getProductById = async (
  id: string
): Promise<Product | null> => {
  const response = await fetch(
    `${API_BASE_URL}/products/${encodeURIComponent(id)}`
  );

  if (response.status === 400 || response.status === 404) {
    return null;
  }

  if (!response.ok) {
    throw new Error(`Failed to fetch product: ${response.status}`);
  }

  const result: { success: boolean; data: ApiProduct } =
    await response.json();

  if (!result.success || !result.data) {
    throw new Error("Invalid product response from the API.");
  }

  const product = result.data;

  return {
    id: product._id,
    name: product.name,
    category: product.category,
    price: product.price,
    image: product.image,
    offer: product.offer,
    healthScore: product.healthScore,
    stock: product.stock ?? 0,
  };
};