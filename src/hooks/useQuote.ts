import { useQuery } from "@tanstack/react-query";
import { ordersApi } from "@/lib/api";
import type { CartItem } from "./useCart";

export function useQuote(items: CartItem[], couponCode?: string) {
  const lines = items.map((item) => ({
    productId: item.product.id,
    variantId: item.variantId || undefined,
    quantity: item.quantity,
  }));
  const query = useQuery({
    queryKey: ["checkout-quote", lines, couponCode || ""],
    queryFn: async () => {
      const { data } = await ordersApi.quote(lines, couponCode);
      if (!data) throw new Error("Could not check prices");
      return data;
    },
    enabled: lines.length > 0,
    retry: false,
    staleTime: 0,
    refetchOnWindowFocus: false,
    gcTime: 0,
  });
  const quote = query.isError ? undefined : query.data;
  const lineTotal = (item: CartItem) =>
    quote?.items.find((i) => i.productId === item.product.id && i.variantId === (item.variantId || null))
      ?.subtotal ??
    (Number(item.product.discountPrice ?? item.product.price) + Number(item.variant?.additionalPrice ?? 0)) *
      item.quantity;
  return { quote, lineTotal, lines, checking: query.isFetching, error: query.error, retry: query.refetch };
}
