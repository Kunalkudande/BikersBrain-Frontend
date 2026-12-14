import { toast } from "@/hooks/use-toast";
import { useRef, createContext, useContext, useState, useCallback, useEffect, type ReactNode } from "react";
import { cartApi, productsApi, visitorApi } from "@/lib/api";
import { getAnalyticsSessionId } from "@/lib/visitorSession";
import { useAuth } from "./useAuth";

const GUEST_CART_KEY = "bb_guest_cart";

export interface CartItem {
  id: string;
  productId: string;
  variantId?: string;
  quantity: number;
  product: {
    id: string;
    name: string;
    slug: string;
    brand: string;
    price: number;
    discountPrice?: number;
    stock: number;
    images: { imageUrl: string }[];
  };
  variant?: {
    id: string;
    size: string;
    color: string;
    stock: number;
    additionalPrice: number;
  };
}

interface Cart {
  id: string;
  items: CartItem[];
}

type ProductSnapshot = Pick<CartItem, "product" | "variant">;

interface CartContextType {
  cart: Cart | null;
  itemCount: number;
  isLoading: boolean;
  cartError: string;
  isGuest: boolean;
  addItem: (productId: string, quantity: number, variantId?: string, snapshot?: ProductSnapshot) => Promise<void>;
  updateItem: (itemId: string, quantity: number) => Promise<void>;
  removeItem: (itemId: string) => Promise<void>;
  clearCart: (purchased?: CartItem[]) => Promise<void>;
  refreshCart: () => Promise<void>;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

function loadGuestCart(): CartItem[] {
  try {
    return JSON.parse(localStorage.getItem(GUEST_CART_KEY) || "[]");
  } catch {
    return [];
  }
}
function saveGuestCart(items: CartItem[]) {
  localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated, isAdmin } = useAuth();
  const [cart, setCart] = useState<Cart | null>(null);
  const [guestItems, setGuestItems] = useState<CartItem[]>(loadGuestCart);
  const [isLoading, setIsLoading] = useState(false);

  const [cartError, setCartError] = useState("");
  const refreshCart = useCallback(async () => {
    setCartError("");
    if (!isAuthenticated) {
      setCart(null);
      return;
    }
    try {
      setIsLoading(true);
      const res = await cartApi.get();
      if (res.success) setCart(res.data as Cart);
    } catch (e) {
      setCartError(e instanceof Error ? e.message : "Could not load cart");
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    refreshCart();
  }, [refreshCart]);

  const merging = useRef(false);
  // When user logs in, merge guest cart items into server cart then clear guest cart
  useEffect(() => {
    if (!isAuthenticated || !guestItems.length || merging.current) return;
    merging.current = true;
    const merge = async () => {
      const remaining = [...guestItems];
      for (const item of guestItems) {
        try {
          const res = await cartApi.addItem(item.productId, item.quantity, item.variantId);
          if (res.success) {
            remaining.splice(remaining.indexOf(item), 1);
            saveGuestCart(remaining);
          }
        } catch {
          /* Preserve unavailable items for retry. */
        }
      }
      setGuestItems(remaining);
      if (remaining.length)
        toast({
          title: "Some items could not transfer",
          description: remaining.map((i) => i.product.name).join(", ") + ". Saved in your guest cart for retry.",
        });
      await refreshCart();
    };
    void merge().finally(() => {
      merging.current = false;
    });
  }, [isAuthenticated]); // only fires when auth state changes

  const addItem = async (productId: string, quantity: number, variantId?: string, snapshot?: ProductSnapshot) => {
    const recordCartAdd = () => {
      if (isAdmin) return;
      const sessionId = getAnalyticsSessionId();
      if (sessionId)
        void visitorApi.track(
          window.location.pathname,
          sessionId,
          document.referrer || undefined,
          "add_to_cart",
          productId,
        );
    };
    if (!isAuthenticated) {
      // Guest mode: store in localStorage
      let productData = snapshot?.product;
      let variantData = snapshot?.variant;

      if (!productData) {
        // Fetch product details if no snapshot provided
        try {
          const res = await productsApi.getBySlug(productId); // fallback: won`t work with ID
          if (res.success) {
            const p = res.data as any;
            productData = {
              id: p.id,
              name: p.name,
              slug: p.slug,
              brand: p.brand,
              price: Number(p.price),
              discountPrice: p.discountPrice ? Number(p.discountPrice) : undefined,
              stock: p.stock,
              images: p.images,
            };
          }
        } catch {
          /* ignore */
        }
      }
      if (!productData) return;

      const items = loadGuestCart();
      const idx = items.findIndex(
        (i) => i.productId === productId && (i.variantId || undefined) === (variantId || undefined),
      );
      const previousQuantity = idx >= 0 ? items[idx].quantity : 0;
      if (idx >= 0) {
        items[idx].quantity = Math.min(
          items[idx].quantity + quantity,
          productData.stock,
          variantData?.stock ?? 10,
          10,
        );
      } else {
        items.push({
          id: `guest-${Date.now()}-${Math.random().toString(36).slice(2)}`,
          productId,
          variantId,
          quantity,
          product: productData,
          variant: variantData,
        });
      }
      saveGuestCart(items);
      setGuestItems([...items]);
      if (
        (items.find((i) => i.productId === productId && (i.variantId || undefined) === (variantId || undefined))
          ?.quantity || 0) > previousQuantity
      )
        recordCartAdd();
      return;
    }
    const res = await cartApi.addItem(productId, quantity, variantId);
    if (res.success) {
      setCart(res.data as Cart);
      recordCartAdd();
    }
  };

  const updateItem = async (itemId: string, quantity: number) => {
    if (!isAuthenticated) {
      const items = loadGuestCart().map((i) =>
        i.id === itemId
          ? { ...i, quantity: Math.min(quantity, 10, i.variant?.stock ?? i.product.stock, i.product.stock) }
          : i,
      );
      saveGuestCart(items);
      setGuestItems([...items]);
      return;
    }
    const res = await cartApi.updateItem(itemId, quantity);
    if (res.success) setCart(res.data as Cart);
  };

  const removeItem = async (itemId: string) => {
    if (!isAuthenticated) {
      const items = loadGuestCart().filter((i) => i.id !== itemId);
      saveGuestCart(items);
      setGuestItems([...items]);
      return;
    }
    const res = await cartApi.removeItem(itemId);
    if (res.success) setCart(res.data as Cart);
  };

  const clearCartAction = async (purchased?: CartItem[]) => {
    if (!isAuthenticated) {
      const remaining = purchased
        ? loadGuestCart().flatMap((line) => {
            const paid = purchased.find((p) => p.id === line.id);
            if (!paid || line.quantity < paid.quantity) return [line];
            return line.quantity === paid.quantity ? [] : [{ ...line, quantity: line.quantity - paid.quantity }];
          })
        : [];
      saveGuestCart(remaining);
      setGuestItems(remaining);
      return;
    }
    await cartApi.clear();
    setCart(null);
  };

  const isGuest = !isAuthenticated;

  // Return effective cart: server cart for auth users, localStorage cart for guests
  const effectiveCart: Cart | null = isAuthenticated
    ? cart
    : guestItems.length > 0
      ? { id: "guest", items: guestItems }
      : null;

  const itemCount = effectiveCart?.items?.reduce((sum, item) => sum + item.quantity, 0) ?? 0;

  return (
    <CartContext.Provider
      value={{
        cart: effectiveCart,
        cartError,
        itemCount,
        isLoading,
        isGuest,
        addItem,
        updateItem,
        removeItem,
        clearCart: clearCartAction,
        refreshCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used within a CartProvider");
  return context;
}
