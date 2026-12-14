import { ProductFilters } from "@/components/ProductFilters";
import { useState, useEffect } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { CatalogCard, type CatalogItem as Product } from "@/components/CatalogCard";
import { SlidersHorizontal, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO, { breadcrumbJsonLd, itemListJsonLd } from "@/components/SEO";
import { listingSeo, pageNumber } from "@/lib/seo";
import { useStorefrontData } from "@/lib/storefrontData";
import { productsApi } from "@/lib/api";

const SORT_OPTIONS = [
  { value: "createdAt:desc", label: "Newest First" },
  { value: "price:asc", label: "Price: Low → High" },
  { value: "price:desc", label: "Price: High → Low" },
  { value: "rating:desc", label: "Top Rated" },
  { value: "name:asc", label: "A → Z" },
];

export default function Products() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialData = useStorefrontData();
  const [products, setProducts] = useState<Product[]>(initialData?.products?.items || []);
  const [total, setTotal] = useState(initialData?.products?.total || 0);
  const [totalPages, setTotalPages] = useState(initialData?.products?.totalPages || 0);
  const [problem, setProblem] = useState("");
  const [attempt, retry] = useState(0);
  const [isLoading, setIsLoading] = useState(!initialData?.products);
  const [brands, setBrands] = useState<string[]>([]);
  const [categories, setCategories] = useState<
    {
      value: string;
      label: string;
      parentId?: string | null;
      id?: string;
      sortOrder?: number;
      description?: string;
      aliases?: string[];
      productCount?: number;
      iconUrl?: string;
      imageUrl?: string;
    }[]
  >(initialData?.categories || []);
  const [sizes, setSizes] = useState<string[]>(initialData?.products?.availableSizes || []);
  const size = searchParams.get("size") || "";
  const minPrice = searchParams.get("minPrice") || "";
  const maxPrice = searchParams.get("maxPrice") || "";
  const browseBrands = searchParams.get("browse") === "brands";
  const [brandQuery, setBrandQuery] = useState("");
  const [brandError, setBrandError] = useState(false);
  const [brandsLoaded, setBrandsLoaded] = useState(false);
  function patch(filters: Record<string, string>) {
    const params = new URLSearchParams(searchParams);
    Object.entries(filters).forEach(([key, value]) => (value ? params.set(key, value) : params.delete(key)));
    params.delete("page");
    setSearchParams(params);
  }
  const [filtersOpen, setFiltersOpen] = useState(false);

  const page = pageNumber(searchParams.get("page"));
  const requested = searchParams.get("category") || "";
  const category = categories.find((c) => c.aliases?.includes(requested))?.value || requested;
  const vehicle = searchParams.get("vehicle") || "";
  const brand = searchParams.get("brand") || "";
  const search = searchParams.get("search") || "";
  const sort = searchParams.get("sort") || "createdAt:desc";
  const inStock = searchParams.get("inStock") === "true";
  const sale = searchParams.get("sale") === "true";

  useEffect(() => {
    setProblem("");
    if (initialData?.products && !attempt) {
      setProducts(initialData.products.items);
      setSizes(initialData.products.availableSizes || []);
      setTotal(initialData.products.total);
      setTotalPages(initialData.products.totalPages);
      setIsLoading(false);
      return;
    }
    let active = true;
    const fetchProducts = async () => {
      setIsLoading(true);
      try {
        const [sortBy, sortOrder] = sort.split(":");
        const params: Record<string, string> = {
          page: String(page),
          limit: "12",
          sortBy,
          sortOrder,
        };
        if (vehicle) params.vehicle = vehicle;
        if (size) params.size = size;
        if (minPrice) params.minPrice = minPrice;
        if (maxPrice) params.maxPrice = maxPrice;
        if (category) params.category = category;
        if (brand) params.brand = brand;
        if (search) params.search = search;
        if (inStock) params.inStock = "true";
        if (sale) params.sale = "true";

        const res = await productsApi.list(params);
        if (active && res.success) {
          const d = res.data as any;
          setProducts(d.items || []);
          setSizes(d.availableSizes || []);
          setTotal(d.total || 0);
          setTotalPages(d.totalPages || 0);
        }
      } catch (e) {
        if (active) setProblem(e instanceof Error ? e.message : "Unable to load products.");
      } finally {
        if (active) setIsLoading(false);
      }
    };
    fetchProducts();
    return () => {
      active = false;
    };
  }, [page, category, brand, search, sort, inStock, sale, vehicle, size, minPrice, maxPrice, attempt]);

  useEffect(() => {
    productsApi
      .getBrands()
      .then((res) => {
        if (res.success) setBrands((res.data as string[]) || []);
        else setBrandError(true);
      })
      .catch(() => setBrandError(true))
      .finally(() => setBrandsLoaded(true));
  }, []);

  useEffect(() => {
    productsApi
      .getCategories()
      .then((res) => {
        if (res.success)
          setCategories(
            (res.data as {
              value: string;
              label: string;
              parentId?: string | null;
              id?: string;
              sortOrder?: number;
              description?: string;
              aliases?: string[];
              productCount?: number;
              iconUrl?: string;
              imageUrl?: string;
            }[]) || [],
          );
      })
      .catch(() => {});
  }, []);

  const updateParams = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams);
    if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    if (key === "category") params.delete("size");
    if (key !== "page") params.delete("page");
    setSearchParams(params, { replace: key === "search" });
  };

  const clearFilters = () => {
    setSearchParams(searchParams.has("sort") ? { sort } : {});
  };

  // SEO: build per-page title and description
  const categoryLabel = category
    ? categories.find((c) => c.value === category)?.label || category.replace(/_/g, " ")
    : "";
  const categoryImage = categories.find((c) => c.value === category)?.imageUrl;
  const categoryDescription = categories.find((c) => c.value === category)?.description;
  const seoTitle = category
    ? `Buy ${categoryLabel} Online India | BikersBrain`
    : search
      ? `Search Results for "${search}" — Bike Parts & Accessories`
      : sale
        ? "Offers on Two-Wheeler Parts, Helmets & Accessories"
        : "All Two-Wheeler Spare Parts, Helmets & Accessories";
  const seoDescription = category
    ? `Shop genuine ${categoryLabel.toLowerCase()} at BikersBrain. 100% authentic, fast delivery across India. Free shipping ₹2,999+.`
    : search
      ? `Showing results for "${search}" — browse genuine bike spare parts, helmets, riding gear & accessories at BikersBrain.`
      : "Browse two-wheeler spare parts, ignition coils, clutch plates, helmets, engine oils and accessories. Find products by category and brand at BikersBrain.";
  const { canonical: seoCanonical, noIndex } = listingSeo(searchParams);
  const pageUrl = (targetPage: number) => {
    const params = new URLSearchParams(searchParams);
    if (targetPage > 1) params.set("page", String(targetPage));
    else params.delete("page");
    return "/products" + (params.toString() ? `?${params}` : "");
  };

  return (
    <div className="min-h-screen bg-background">
      <SEO
        title={seoTitle + (page > 1 ? ` — Page ${page}` : "")}
        description={seoDescription}
        canonical={seoCanonical}
        noIndex={noIndex || !!vehicle || (!isLoading && products.length === 0)}
        keywords={`buy ${categoryLabel.toLowerCase() || "bike spare parts"} online, automotive ${categoryLabel.toLowerCase() || "accessories"}, automotive parts India, genuine vehicle accessories`}
        jsonLd={[
          breadcrumbJsonLd([
            { name: "Home", url: "/" },
            { name: category ? categoryLabel : "All Products", url: seoCanonical },
          ]),
          ...(products.length > 0 ? [itemListJsonLd(products, category ? categoryLabel : "All Products")] : []),
        ]}
      />
      <Header />
      <main>
        {/* Page Header */}
        <section className="bg-secondary/30 border-b border-border py-8">
          <div className="container mx-auto px-4">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="min-w-0 max-w-full [overflow-wrap:anywhere]">
                <h1 className="font-oswald text-3xl md:text-4xl font-bold uppercase">
                  {browseBrands
                    ? "Brands"
                    : brand ||
                      (category
                        ? categories.find((c) => c.value === category)?.label || "Products"
                        : search
                          ? `Results for "${search}"`
                          : sale
                            ? "Current Offers"
                            : "All Products")}
                </h1>
                {categoryImage && (
                  <img className="mt-3 h-24 rounded-lg object-cover" src={categoryImage} alt={categoryLabel} />
                )}
                {category && (
                  <p className="text-muted-foreground mt-3 max-w-2xl text-sm">
                    {categoryDescription ||
                      `Browse ${categoryLabel.toLowerCase()} and check each product’s size, specifications and vehicle compatibility before ordering.`}{" "}
                    <Link to="/contact" className="text-primary underline">
                      Need help finding the right fit?
                    </Link>
                  </p>
                )}
                <p className="text-muted-foreground mt-1">
                  {total} product{total !== 1 ? "s" : ""} found
                </p>
              </div>
              <div className="flex items-center gap-3 w-full md:w-auto">
                <Select value={sort} onValueChange={(v) => updateParams("sort", v)}>
                  <SelectTrigger
                    className="min-w-0 flex-1 md:flex-none md:w-[200px] bg-card"
                    aria-label="Sort products"
                  >
                    <SelectValue placeholder="Sort by" />
                  </SelectTrigger>
                  <SelectContent>
                    {SORT_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button variant="outline" className="md:hidden" onClick={() => setFiltersOpen(!filtersOpen)}>
                  <SlidersHorizontal className="h-4 w-4 mr-2" /> Filters
                </Button>
              </div>
            </div>
          </div>
        </section>

        <div className="container mx-auto px-4 py-8">
          {browseBrands && (
            <section className="mb-8 rounded-xl border border-primary/30 p-4 md:p-6 bg-card">
              <div className="flex flex-wrap gap-3 items-center justify-between">
                <h2 className="text-xl font-oswald uppercase">Shop by brand</h2>
                <input
                  className="bg-background border rounded-md px-3 py-2 max-w-full"
                  type="search"
                  aria-label="Find a brand"
                  placeholder="Find a brand"
                  value={brandQuery}
                  onChange={(e) => setBrandQuery(e.target.value)}
                />
              </div>
              <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
                {brands
                  .filter((b) => b.toLowerCase().includes(brandQuery.trim().toLowerCase()))
                  .map((b) => (
                    <Link
                      className="rounded-lg border hover:border-primary p-3 break-words"
                      to={"/products?brand=" + encodeURIComponent(b)}
                      key={b}
                    >
                      {b}
                    </Link>
                  ))}
                {!brands.some((b) => b.toLowerCase().includes(brandQuery.trim().toLowerCase())) && (
                  <p>
                    {brandError
                      ? "Unable to load brands."
                      : brandsLoaded
                        ? "No matching brands"
                        : "Loading brands…"}
                  </p>
                )}
              </div>
            </section>
          )}
          <div className="flex gap-8">
            <ProductFilters
              {...{
                categories,
                brands,
                category,
                brand,
                vehicle,
                search,
                inStock,
                sale,
                total,
                size,
                sizes,
                minPrice,
                maxPrice,
                patch,
              }}
              change={updateParams}
              clear={clearFilters}
              open={filtersOpen}
              setOpen={setFiltersOpen}
              loading={isLoading}
            >
              {isLoading ? (
                <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="bg-card rounded-lg border border-border overflow-hidden">
                      <Skeleton className="aspect-square" />
                      <div className="p-4 space-y-2">
                        <Skeleton className="h-3 w-16" />
                        <Skeleton className="h-4 w-full" />
                        <Skeleton className="h-4 w-20" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : problem ? (
                <div role="alert" className="text-center py-16">
                  {problem} <Button onClick={() => retry((n) => n + 1)}>Retry</Button>
                </div>
              ) : products.length === 0 ? (
                <div className="text-center py-20">
                  <Search className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="font-oswald text-xl font-bold mb-2">No products found</h3>
                  <p className="text-muted-foreground mb-6">Try adjusting your filters or search terms</p>
                  {vehicle && (
                    <div className="mb-6 space-y-2">
                      <p>No matching fitment records. Keyword results may include parts with unverified fit.</p>
                      <Button variant="outline" onClick={() => patch({ vehicle: "", search: vehicle })}>
                        Search for “{vehicle}” instead
                      </Button>
                    </div>
                  )}
                  <Button onClick={clearFilters}>Clear Filters</Button>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
                    {products.map((product) => (
                      <CatalogCard product={product} size={size} key={product.id} />
                    ))}
                  </div>

                  {/* Pagination */}
                  {totalPages > 1 && (
                    <div className="flex items-center justify-center flex-wrap gap-2 mt-10">
                      {page > 1 ? (
                        <Button variant="outline" asChild>
                          <Link rel="prev" to={pageUrl(page - 1)}>
                            Previous
                          </Link>
                        </Button>
                      ) : (
                        <Button variant="outline" disabled>
                          Previous
                        </Button>
                      )}
                      {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                        const p = page <= 3 ? i + 1 : page + i - 2;
                        if (p < 1 || p > totalPages) return null;
                        return (
                          <Button key={p} variant={p === page ? "default" : "outline"} asChild className="w-10">
                            <Link
                              to={pageUrl(p)}
                              aria-current={p === page ? "page" : undefined}
                              aria-label={`Page ${p}`}
                            >
                              {p}
                            </Link>
                          </Button>
                        );
                      })}
                      {page < totalPages ? (
                        <Button variant="outline" asChild>
                          <Link rel="next" to={pageUrl(page + 1)}>
                            Next
                          </Link>
                        </Button>
                      ) : (
                        <Button variant="outline" disabled>
                          Next
                        </Button>
                      )}
                    </div>
                  )}
                </>
              )}
            </ProductFilters>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
