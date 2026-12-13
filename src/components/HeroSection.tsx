import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import useEmblaCarousel from "embla-carousel-react";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { bannersApi, type HomepageBanner } from "@/lib/api";
import { useStorefrontData } from "@/lib/storefrontData";
import heroBg from "@/assets/hero-bike-gear.jpg";

function DefaultHero() {
  return (
    <div className="relative h-[410px] sm:h-[480px] lg:h-[530px] overflow-hidden bg-[#141414]">
      <img src={heroBg} alt="Two-wheeler spare parts and riding gear from BikersBrain" className="absolute inset-0 h-full w-full object-cover object-center" loading="eager" {...{ fetchpriority: "high" }} width={1920} height={680} />
      <div className="absolute inset-0 bg-gradient-to-r from-black/95 via-black/65 to-black/20" />
      <div className="relative container mx-auto flex h-full items-center px-4">
        <div className="max-w-xl">
          <span className="mb-4 inline-block rounded bg-primary/20 px-3 py-1 font-barlow-condensed text-xs font-semibold uppercase tracking-widest text-primary">Parts, oils, gear & accessories</span>
          <h1 className="mb-4 font-oswald text-4xl font-bold uppercase leading-tight sm:text-5xl lg:text-6xl">Gear up for <span className="text-primary">every ride</span></h1>
          <p className="mb-7 max-w-md text-base text-white/75 sm:text-lg">Shop genuine two-wheeler spare parts, helmets, riding gear and accessories.</p>
          <Link to="/products" className="inline-flex items-center gap-2 rounded bg-primary px-7 py-3 font-barlow-condensed font-semibold uppercase tracking-wider text-primary-foreground hover:bg-primary/90">Shop now <ArrowRight size={18} /></Link>
        </div>
      </div>
    </div>
  );
}

export default function HeroSection() {
  const initial = useStorefrontData()?.banners;
  const { data } = useQuery({
    queryKey: ["homepage-banners"],
    queryFn: bannersApi.getPublic,
    initialData: initial ? { success: true, data: initial } : undefined,
    staleTime: 60_000,
  });
  const banners = (data?.data ?? []) as HomepageBanner[];
  const [viewport, api] = useEmblaCarousel({ loop: banners.length > 1 });
  const [selected, setSelected] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduceMotion(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!api) return;
    const onSelect = () => setSelected(api.selectedScrollSnap());
    onSelect();
    api.on("select", onSelect);
    api.on("reInit", onSelect);
    return () => { api.off("select", onSelect); api.off("reInit", onSelect); };
  }, [api]);

  useEffect(() => {
    if (!api || banners.length < 2 || paused || reduceMotion) return;
    const timer = window.setInterval(() => api.scrollNext(), 6000);
    return () => window.clearInterval(timer);
  }, [api, banners.length, paused, reduceMotion]);

  return (
    <section aria-label="Featured offers" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocusCapture={() => setPaused(true)} onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false); }}>
      {banners.length === 0 ? <DefaultHero /> : (
        <div className="relative overflow-hidden bg-[#151515]">
          {!banners[0].headline && <h1 className="sr-only">BikersBrain motorcycle parts, helmets and riding gear</h1>}
          <div ref={viewport} className="overflow-hidden">
            <div className="flex touch-pan-y">
              {banners.map((banner, index) => {
                const hasCopy = Boolean(banner.headline || banner.description || banner.buttonText);
                return (
                  <div className="relative min-w-0 flex-[0_0_100%]" key={banner.id}>
                    <Link to={banner.targetUrl} className="relative block h-[360px] sm:h-[430px] lg:h-[520px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-primary" aria-label={banner.altText}>
                      <picture>
                        {banner.mobileImageUrl && <source media="(max-width: 639px)" srcSet={banner.mobileImageUrl} />}
                        <img src={banner.desktopImageUrl} alt={banner.altText} className="absolute inset-0 h-full w-full object-cover object-center" loading={index === 0 ? "eager" : "lazy"} {...(index === 0 ? { fetchpriority: "high" } : {})} decoding="async" />
                      </picture>
                      {hasCopy && <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/40 to-transparent" />}
                      {hasCopy && (
                        <div className="relative container mx-auto flex h-full items-center px-6 sm:px-10 lg:px-16">
                          <div className="max-w-xl">
                            {banner.headline && (index === 0 ? <h1 className="font-oswald text-3xl font-bold uppercase leading-tight text-white sm:text-5xl lg:text-6xl">{banner.headline}</h1> : <h2 className="font-oswald text-3xl font-bold uppercase leading-tight text-white sm:text-5xl lg:text-6xl">{banner.headline}</h2>)}
                            {banner.description && <p className="mt-4 max-w-md text-sm text-white/85 sm:text-lg">{banner.description}</p>}
                            {banner.buttonText && <span className="mt-6 inline-flex items-center gap-2 rounded bg-primary px-6 py-3 font-barlow-condensed font-bold uppercase tracking-wider text-primary-foreground">{banner.buttonText}<ArrowRight size={17} /></span>}
                          </div>
                        </div>
                      )}
                    </Link>
                  </div>
                );
              })}
            </div>
          </div>
          {banners.length > 1 && (
            <>
              <button type="button" onClick={() => api?.scrollPrev()} aria-label="Previous offer" className="absolute left-3 top-1/2 hidden -translate-y-1/2 rounded-full bg-black/50 p-2 text-white hover:bg-black/75 sm:block"><ChevronLeft size={23} /></button>
              <button type="button" onClick={() => api?.scrollNext()} aria-label="Next offer" className="absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-full bg-black/50 p-2 text-white hover:bg-black/75 sm:block"><ChevronRight size={23} /></button>
              <div className="absolute bottom-4 left-0 right-0 flex justify-center gap-2" aria-label="Choose an offer">
                {banners.map((banner, index) => <button key={banner.id} type="button" onClick={() => api?.scrollTo(index)} aria-label={`Show offer ${index + 1}`} aria-current={selected === index ? "true" : undefined} className={`h-2 rounded-full transition-all ${selected === index ? "w-8 bg-primary" : "w-2 bg-white/70 hover:bg-white"}`} />)}
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}
