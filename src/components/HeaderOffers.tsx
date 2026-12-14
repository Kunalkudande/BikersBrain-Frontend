import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { couponsApi, settingsApi, type PublicCoupon } from "@/lib/api";
import { readHeaderOffers, type HeaderOffer } from "@/lib/headerOffers";

const rupees = (value: number) => `₹${new Intl.NumberFormat("en-IN").format(value)}`;

function couponOffer(coupon: PublicCoupon): HeaderOffer {
  const saving = coupon.discountType === "PERCENTAGE"
    ? `${coupon.discountValue}% off`
    : `${rupees(coupon.discountValue)} off`;
  const minimum = coupon.minPurchase > 0 ? ` on orders of ${rupees(coupon.minPurchase)}+` : "";
  return { text: `Use ${coupon.code} for ${saving}${coupon.maxDiscount ? " up to "+rupees(coupon.maxDiscount) : ""}${minimum}`, href: "/products", active: true };
}

export default function HeaderOffers() {
  const { data } = useQuery({ queryKey: ["header-offers"], queryFn: settingsApi.getPublic, staleTime: 60_000 });
  const { data: couponData } = useQuery({ queryKey: ["public-coupons"], queryFn: couponsApi.getPublic, staleTime: 60_000, refetchInterval: 60_000 });
  const offers = [
    ...readHeaderOffers((data?.data as Record<string, string> | undefined)?.header_offers).filter(offer => offer.active),
    ...(couponData?.data ?? []).map(couponOffer),
  ];
  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    if (offers.length < 2 || hovered || focused || reducedMotion) return;
    const timer = window.setInterval(() => setIndex(current => (current + 1) % offers.length), 6000);
    return () => window.clearInterval(timer);
  }, [offers.length, hovered, focused, reducedMotion]);
  if (!offers.length) return null;
  const current = index % offers.length;
  const offer = offers[current];
  const move = (direction: number) => setIndex((current + direction + offers.length) % offers.length);
  return (
    <div className="min-w-0" role="region" aria-label="Store offers"
      onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)} onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}>
      <div className="mx-auto flex min-h-8 max-w-2xl items-center justify-center gap-1">
        {offers.length > 1 && <button type="button" aria-label="Previous announcement" onClick={() => move(-1)} className="shrink-0 rounded p-2 hover:bg-black/10 focus-visible:outline focus-visible:outline-2"><ChevronLeft size={17} /></button>}
        <div className="flex min-w-0 flex-1 items-center justify-center py-1 text-center text-xs font-semibold leading-snug">
          {offer.href ? <Link to={offer.href} className="underline underline-offset-2 hover:opacity-80">{offer.text}</Link> : <span>{offer.text}</span>}
        </div>
        {offers.length > 1 && <button type="button" aria-label="Next announcement" onClick={() => move(1)} className="shrink-0 rounded p-2 hover:bg-black/10 focus-visible:outline focus-visible:outline-2"><ChevronRight size={17} /></button>}
      </div>
    </div>
  );
}
