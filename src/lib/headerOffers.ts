export interface HeaderOffer {
  text: string;
  href: string;
  active: boolean;
}

export const defaultHeaderOffers: HeaderOffer[] = [
  { text: "Free shipping on orders over ₹2,999", href: "/shipping-policy", active: true },
  { text: "Explore the latest offers on helmets, parts & riding gear", href: "/products?sale=true", active: true },
];

export function readHeaderOffers(value?: string): HeaderOffer[] {
  if (value === undefined) return defaultHeaderOffers;
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) return defaultHeaderOffers;
    return parsed.filter((item): item is HeaderOffer =>
      item && typeof item.text === "string" && typeof item.href === "string" && typeof item.active === "boolean" &&
      (item.href === "" || (/^\/(?!\/)/.test(item.href) && !item.href.includes("\\"))),
    );
  } catch { return defaultHeaderOffers; }
}
