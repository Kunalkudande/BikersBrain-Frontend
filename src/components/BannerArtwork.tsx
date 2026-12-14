import { ArrowRight } from "lucide-react";
import type { HomepageBanner } from "@/lib/api";
import "./banner-artwork.css";
type Artwork = Pick<
  HomepageBanner,
  "desktopImageUrl" | "mobileImageUrl" | "altText" | "headline" | "description" | "buttonText"
>;
export default function BannerArtwork({
  banner: b,
  first = false,
  preview,
}: {
  banner: Artwork;
  first?: boolean;
  preview?: "phone" | "desktop";
}) {
  const Heading = first ? "h1" : "h2";
  return (
    <div className="offer-art bg-card">
      <div className="grid items-center">
        <picture className="col-start-1 row-start-1">
          {!preview && b.mobileImageUrl && <source width={750} height={800} media="(max-width:639px)" srcSet={b.mobileImageUrl} />}
          <img
            width={preview==="phone"&&b.mobileImageUrl?750:1920}
            height={preview==="phone"&&b.mobileImageUrl?800:640}
            className="block w-full h-auto"
            alt={b.altText}
            src={preview === "phone" && b.mobileImageUrl ? b.mobileImageUrl : b.desktopImageUrl}
            loading={first || preview ? "eager" : "lazy"}
            {...(first ? { fetchpriority: "high" } : {})}
          />
        </picture>
        {b.headline || b.description || b.buttonText ? (
          <div className="offer-copy min-w-0 p-4 break-words text-white">
            {b.headline && (
              <Heading className="font-oswald uppercase text-2xl font-bold leading-tight">{b.headline}</Heading>
            )}
            {b.description && <p className="mt-2 text-sm text-white/85 max-w-md">{b.description}</p>}
            {b.buttonText && (
              <span className="mt-3 inline-flex items-center gap-2 rounded bg-primary px-4 py-2 font-barlow-condensed font-semibold uppercase tracking-wide text-primary-foreground">
                {b.buttonText}
                <ArrowRight size={16} />
              </span>
            )}
          </div>
        ) : (
          !b.mobileImageUrl && (
            <div
              aria-hidden
              className="offer-caption min-h-14 flex items-center gap-4 px-4 pt-3 pb-1 text-sm font-semibold"
            >
              {b.altText}
              <ArrowRight className="ml-auto shrink-0 text-primary" size={18} />
            </div>
          )
        )}
      </div>
    </div>
  );
}
