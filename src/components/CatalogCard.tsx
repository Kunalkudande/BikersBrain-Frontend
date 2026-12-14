import { SITE_URL } from "@/lib/seo";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Heart, ShoppingCart, MessageCircle, Star, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCart } from "@/hooks/useCart";
import { useWishlist, type WishlistProduct } from "@/hooks/useWishlist";
import { toast } from "@/hooks/use-toast";
import { startingVariant } from "@/lib/catalogPrice";

export type CatalogItem = WishlistProduct & {
  category: string;
  variants: { id: string; stock: number; additionalPrice: number; size: string; color: string }[];
};

export function CatalogCard({
  product: p,
  size = "",
  featured = false,
}: {
  product: CatalogItem;
  size?: string;
  featured?: boolean;
}) {
  const { addItem, cart } = useCart();
  const { has, toggle } = useWishlist();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const option = startingVariant(p.variants, size);
  const extra = Number(option?.additionalPrice ?? 0);
  const price = Number(p.discountPrice ?? p.price) + extra;
  const mrp = Number(p.price) + extra;
  const available = (option?.stock ?? p.stock) > 0;
  const link = "/products/" + p.slug + (size ? "?size=" + encodeURIComponent(size) : "");
  const snapshot = {
    ...p,
    price: Number(p.price),
    discountPrice: p.discountPrice == null ? undefined : Number(p.discountPrice),
    rating: Number(p.rating),
  };
  const phone = import.meta.env.VITE_WHATSAPP_NUMBER;
  const saved = has(p.id);
  async function add(checkout = false) {
    if (busy) return;
    if ((cart?.items.find((i) => i.productId === p.id)?.quantity || 0) >= Math.min(p.stock, 10)) {
      toast({ title: "Cart limit reached", description: "Check the quantity in your cart." });
      return;
    }
    setBusy(true);
    try {
      await addItem(p.id, 1, undefined, { product: snapshot });
      if (checkout) navigate("/checkout");
      else toast({ title: "Added to cart", description: p.name });
    } catch (e) {
      toast({
        title: "Couldn't add to cart",
        description: e instanceof Error ? e.message : "Please try again.",
        variant: "destructive",
      });
    } finally {
      setBusy(false);
    }
  }
  return (
    <article className="relative min-w-0 flex flex-col rounded-xl border bg-card overflow-hidden transition-colors hover:border-primary/50">
      <Link className="group flex flex-col flex-1" to={link}>
        <div className="relative aspect-square bg-secondary grid place-items-center overflow-hidden">
          {p.images[0] ? (
            <img
              src={p.images[0].imageUrl}
              alt={p.name}
              loading="lazy"
              className="absolute inset-0 w-full h-full object-contain motion-safe:transition-transform group-hover:scale-105"
            />
          ) : (
            <Package className="text-muted-foreground" />
          )}
          {mrp > price && (
            <span className="absolute top-2 left-2 rounded bg-red-600 text-white text-xs font-bold px-2 py-1">
              {Math.round(((mrp - price) / mrp) * 100)}% off
            </span>
          )}
        </div>
        <div className="flex flex-1 flex-col p-2.5 sm:p-3 gap-1">
          <span className="text-xs text-muted-foreground uppercase tracking-wide truncate">{p.brand}</span>
          <h3 className="text-sm font-semibold leading-snug line-clamp-2 break-words group-hover:text-primary">
            {p.name}
          </h3>
          {p.totalReviews > 0 && (
            <span className="flex gap-1 items-center text-xs text-muted-foreground">
              <Star className="size-3 fill-warning text-warning" />
              {Number(p.rating).toFixed(1)} ({p.totalReviews})
            </span>
          )}
          <div className="mt-auto pt-1 flex flex-wrap items-baseline gap-x-1.5">
            {option && <span className="text-xs text-muted-foreground">From</span>}
            <strong className="font-oswald text-lg">₹{price.toLocaleString("en-IN")}</strong>
            {mrp > price && <s className="text-xs text-muted-foreground">₹{mrp.toLocaleString("en-IN")}</s>}
          </div>
        </div>
      </Link>
      <button
        aria-label={(saved ? "Remove from wishlist: " : "Save to wishlist: ") + p.name}
        aria-pressed={saved}
        className="absolute right-1.5 top-1.5 bg-black/75 text-white p-2.5 rounded-full hover:text-primary"
        onClick={() => toggle(p.id, snapshot)}
      >
        <Heart className={"size-4 " + (saved ? "fill-primary text-primary" : "")} />
      </button>
      <div className="p-2.5 sm:p-3 pt-0 sm:pt-0 space-y-2">
        {available && option ? (
          <Button asChild className="w-full px-1 text-xs sm:text-sm">
            <Link to={link}>Choose options</Link>
          </Button>
        ) : (
          <Button className="w-full px-1 text-xs sm:text-sm" disabled={busy || !available} onClick={() => add()}>
            <ShoppingCart className="size-4" />
            {!available ? "Sold out" : busy ? "Adding…" : "Add to cart"}
          </Button>
        )}
        {featured && (
          <div className="flex gap-1">
            {option ? (
              <Button asChild variant="outline" className="flex-1 px-1 text-xs">
                <Link to={link}>View details</Link>
              </Button>
            ) : (
              <Button
                variant="outline"
                className="flex-1 px-1 text-xs"
                disabled={busy || !available}
                onClick={() => add(true)}
              >
                Buy now
              </Button>
            )}
            {phone && (
              <Button asChild variant="outline" size="icon" className="text-green-400">
                <a
                  aria-label={"Ask about " + p.name + " on WhatsApp"}
                  href={
                    "https://wa.me/" +
                    phone +
                    "?text=" +
                    encodeURIComponent("Hi, I'm interested in " + p.name + " " + SITE_URL + link)
                  }
                  target="_blank"
                  rel="noreferrer"
                >
                  <MessageCircle />
                </a>
              </Button>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
