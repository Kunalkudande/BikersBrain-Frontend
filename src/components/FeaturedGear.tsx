import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { productsApi } from "@/lib/api";
import { CatalogCard, type CatalogItem as Product } from "./CatalogCard";
import { useStorefrontData } from "@/lib/storefrontData";

interface Category {
  value: string;
  label: string;
  group: string;
  groupSortOrder?: number;
}

const FeaturedGear = () => {
  const initial = useStorefrontData();
  const { data: catData } = useQuery({
    queryKey: ["categories-public"],
    initialData: initial?.categories ? { success: true, data: initial.categories } : undefined,
    queryFn: () => productsApi.getCategories(),
    staleTime: 1000 * 60 * 30,
  });

  const { data: prodData, isLoading } = useQuery({
    queryKey: ["products", "featured-gear"],
    initialData: initial?.products ? { success: true, data: initial.products } : undefined,
    queryFn: () => productsApi.getAll({ limit: 100, sortBy: "createdAt", order: "desc" }),
    staleTime: 1000 * 60 * 5,
  });

  const categories: Category[] = (catData?.data as Category[]) ?? [];
  const allProducts: Product[] = (prodData?.data as { items?: Product[] })?.items ?? [];

  /* ── Group products by category group (respecting admin sort order) ── */
  const groupToCatValues: Record<string, string[]> = {};
  const groupSortOrderMap: Record<string, number> = {};
  for (const c of categories) {
    (groupToCatValues[c.group] ??= []).push(c.value);
    if (groupSortOrderMap[c.group] === undefined) {
      groupSortOrderMap[c.group] = c.groupSortOrder ?? 0;
    }
  }

  // Sort groups by groupSortOrder, then alphabetically
  const sortedGroupNames = Object.keys(groupToCatValues).sort((a, b) => {
    const aO = groupSortOrderMap[a] ?? 0;
    const bO = groupSortOrderMap[b] ?? 0;
    return aO - bO || a.localeCompare(b);
  });

  const groupedProducts: { group: string; products: Product[] }[] = [];
  for (const group of sortedGroupNames) {
    const catValues = groupToCatValues[group];
    if (!catValues?.length) continue;
    const products = allProducts.filter((p) => catValues.includes(p.category));
    if (products.length === 0) continue;
    groupedProducts.push({ group, products });
  }

  /* ── Skeleton while loading ── */
  const SkeletonGrid = () => (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4 md:gap-6">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="bg-card rounded-lg border border-border overflow-hidden animate-pulse">
          <div className="aspect-square bg-secondary" />
          <div className="p-4 space-y-2">
            <div className="h-3 w-16 bg-secondary rounded" />
            <div className="h-4 w-full bg-secondary rounded" />
            <div className="h-3 w-24 bg-secondary rounded" />
            <div className="h-5 w-20 bg-secondary rounded" />
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <section className="py-8 md:py-16">
      <div className="container mx-auto px-4">
        {/* ── Section header ── */}
        <div className="flex items-end justify-between mb-6 md:mb-12">
          <div>
            <h2 className="font-oswald text-3xl md:text-4xl font-bold uppercase">
              Featured <span className="text-primary">Gear</span>
            </h2>
            <p className="text-muted-foreground mt-2">Hand-picked by our experts</p>
          </div>
          <Link
            to="/products"
            className="hidden md:inline-flex items-center gap-1 text-primary font-barlow-condensed font-semibold tracking-wider uppercase text-sm hover:underline"
          >
            View All <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {/* ── Loading state ── */}
        {isLoading && groupedProducts.length === 0 && (
          <div className="space-y-14">
            {[1, 2].map((i) => (
              <div key={i}>
                <div className="h-7 w-40 bg-secondary rounded mb-6 animate-pulse" />
                <SkeletonGrid />
              </div>
            ))}
          </div>
        )}

        {/* ── Category groups ── */}
        <div className="space-y-16">
          {groupedProducts.map(({ group, products }) => (
            <div key={group}>
              {/* Group header with divider */}
              <div className="flex items-center gap-4 mb-8">
                <h3 className="font-oswald text-xl md:text-2xl font-bold uppercase tracking-wide min-w-0 break-words">
                  {group}
                </h3>
                <div className="flex-1 h-px bg-border" />
                <Link
                  to={`/products?category=${encodeURIComponent((groupToCatValues[group] ?? [])[0] ?? "")}`}
                  className="text-xs font-barlow-condensed font-semibold tracking-wider uppercase text-primary hover:underline whitespace-nowrap"
                >
                  View All →
                </Link>
              </div>

              {/* Product grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4 md:gap-6">
                {products.slice(0, 12).map((product) => (
                  <CatalogCard key={product.id} product={product} featured />
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Mobile View All */}
        <div className="mt-10 text-center md:hidden">
          <Button variant="outline" asChild>
            <Link to="/products" className="font-barlow-condensed font-semibold tracking-wider uppercase">
              View All Products
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
};

export default FeaturedGear;
