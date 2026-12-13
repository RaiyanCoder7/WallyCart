import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";

import type {
  CartItem,
  Product,
} from "../types";


interface CartContextValue {
  cartItems: CartItem[];
  addToCart: (product: Product) => void;
  updateQuantity: (id: Product["id"], change: number) => void;
  removeItem: (id: Product["id"]) => void;
  clearCart: () => void;
  totalItems: number;
  total: number;
}

const CartContext = createContext<
  CartContextValue | undefined
>(undefined);

interface CartProviderProps {
  children: React.ReactNode;
}

export const CartProvider = ({
  children,
}: CartProviderProps) => {
  const [cartItems, setCartItems] =
    useState<CartItem[]>(() => {
      try {
        const savedCart =
          localStorage.getItem("wallycart-cart");

        return savedCart
          ? (JSON.parse(savedCart) as CartItem[])
          : [];
      } catch {
        return [];
      }
    });

  useEffect(() => {
    localStorage.setItem(
      "wallycart-cart",
      JSON.stringify(cartItems)
    );
  }, [cartItems]);

    const addToCart = (product: Product): void => {
    setCartItems((prev) => {
      const existingItem = prev.find(
        (item) => item.id === product.id
      );

      if (existingItem) {
        if (
          product.stock !== undefined &&
          existingItem.quantity >= product.stock
        ) {
          return prev;
        }

        return prev.map((item) =>
          item.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }

      if (product.stock !== undefined && product.stock < 1) {
        return prev;
      }

      return [...prev, { ...product, quantity: 1 }];
    });
  };

    const updateQuantity = (
    id: Product["id"],
    change: number
  ): void => {
    setCartItems((prev) =>
      prev
        .map((item) => {
          if (item.id !== id) return item;

          const next = item.quantity + change;
          const capped =
            item.stock !== undefined ? Math.min(next, item.stock) : next;

          return { ...item, quantity: capped };
        })
        .filter((item) => item.quantity > 0)
    );
  };

  const removeItem = (id: Product["id"]): void => {
    setCartItems((prev) =>
      prev.filter((item) => item.id !== id)
    );
  };

  
  const clearCart = (): void => {
    setCartItems([]);
  };

  const totalItems = cartItems.reduce(
    (sum, item) => sum + item.quantity,
    0
  );

  const total = cartItems.reduce(
    (sum, item) =>
      sum + item.price * item.quantity,
    0
  );

  return (
    <CartContext.Provider
      value={{
        cartItems,
        addToCart,
        updateQuantity,
        removeItem,
        clearCart,
        totalItems,
        total,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = (): CartContextValue => {
  const context = useContext(CartContext);

  if (!context) {
    throw new Error(
      "useCart must be used inside CartProvider"
    );
  }

  return context;
};