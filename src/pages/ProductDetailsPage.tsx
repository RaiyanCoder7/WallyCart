import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  FaArrowLeft,
  FaMinus,
  FaPlus,
  FaShoppingCart,
  FaCheckCircle,
} from "react-icons/fa";

import { getProductById } from "../services/productService";
import { useCart } from "../context/CartContext";
import type { Product } from "../types";

const ProductDetailsPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToCart } = useCart();

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      if (!id) {
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError("");
        const data = await getProductById(id);

        if (!cancelled) {
          setProduct(data);
        }
      } catch {
        if (!cancelled) {
          setError("Unable to load this product. Please try again.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="product-not-found">
        <p>Loading product...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="product-not-found">
        <h2>Something went wrong</h2>
        <p role="alert">{error}</p>
        <button type="button" onClick={() => window.location.reload()}>
          Retry
        </button>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="product-not-found">
        <h2>Product not found</h2>
        <p>The product you're looking for doesn't exist.</p>

        <button type="button" onClick={() => navigate("/products")}>
          Back to Products
        </button>
      </div>
    );
  }

  const stock = product.stock ?? 0;
  const outOfStock = stock < 1;

  const handleAddToCart = () => {
    for (let i = 0; i < quantity; i++) {
      addToCart(product);
    }

    setAdded(true);
  };

  return (
    <div className="product-details-page">
      <button
        type="button"
        className="back-button"
        onClick={() => navigate("/products")}
      >
        <FaArrowLeft />
        Back to Products
      </button>

      <div className="product-details">
        <div className="product-details-image">
          <img src={product.image} alt={product.name} />

          {product.offer && (
            <span className="details-offer">{product.offer}</span>
          )}
        </div>

        <div className="product-details-info">
          <span className="details-category">{product.category}</span>

          <h1>{product.name}</h1>

          <div className="details-price">₹{product.price}</div>

          <div className="details-rating">
            <FaCheckCircle />
            {outOfStock
              ? "Currently out of stock"
              : stock <= 5
                ? `Only ${stock} left`
                : "In stock"}
          </div>

          <p className="details-description">
            Discover this everyday essential from WallyCart.
            Explore its details, choose your quantity,
            and add it to your shopping cart.
          </p>

          <div className="details-divider" />

          <div className="quantity-section">
            <span>Quantity</span>

            <div className="quantity-control">
              <button
                type="button"
                onClick={() =>
                  setQuantity((prev) => Math.max(1, prev - 1))
                }
                disabled={quantity === 1}
                aria-label="Decrease quantity"
              >
                <FaMinus />
              </button>

              <strong>{quantity}</strong>

              <button
                type="button"
                onClick={() =>
                  setQuantity((prev) => Math.min(stock, prev + 1))
                }
                disabled={outOfStock || quantity >= stock}
                aria-label="Increase quantity"
              >
                <FaPlus />
              </button>
            </div>
          </div>

          <div className="details-total">
            <span>Total</span>
            <strong>₹{product.price * quantity}</strong>
          </div>

          <button
            type="button"
            className="details-add-button"
            onClick={handleAddToCart}
            disabled={outOfStock}
          >
            {added ? <FaCheckCircle /> : <FaShoppingCart />}

            {outOfStock
              ? "Out of stock"
              : added
                ? "Added to Cart"
                : "Add to Cart"}
          </button>

          {added && (
            <button
              type="button"
              className="view-cart-button"
              onClick={() => navigate("/cart")}
            >
              View Cart
            </button>
          )}

          <div className="details-benefits">
            <div>
              <FaCheckCircle />
              Easy quantity selection
            </div>

            <div>
              <FaCheckCircle />
              Cart updates instantly
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProductDetailsPage;