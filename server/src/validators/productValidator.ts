import { z } from "zod";

const productFields = z.object({
  name: z.string().trim().min(2, "Product name is required"),

  category: z.string().trim().min(2, "Category is required"),

  price: z.number().positive("Price must be greater than zero"),

  image: z.string().trim().min(1, "Image is required"),

  offer: z.string().trim(),

  healthScore: z.number().min(0).max(10),

  stock: z
    .number()
    .int("Stock must be a whole number")
    .min(0, "Stock cannot be negative"),
});

// Creating a product: offer is optional and defaults to an empty string.
export const createProductSchema = productFields.extend({
  offer: z.string().trim().default(""),
});

// Patching a product: no defaults, so omitted fields stay untouched.
export const updateProductSchema = productFields.partial().refine(
  (data) => Object.keys(data).length > 0,
  {
    message: "At least one field must be provided.",
  }
);