import { useRef, useState, type ReactNode } from "react";
import { ArrowRight, Check, ChevronDown, ChevronRight, Search, Bike, SlidersHorizontal, X } from "lucide-react";
import { flattenCategories } from "@/lib/categoryTree";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";

type Category = {
  id?: string;
  parentId?: string | null;
  value: string;
  label: string;
  productCount?: number;
  iconUrl?: string;
  sortOrder?: number;
};
type Props = {
  categories: Category[];
  brands: string[];
  category: string;
  brand: string;
  search: string;
  vehicle: string;
  minPrice: string;
  maxPrice: string;
  sizes: string[];
  size: string;
  patch: (values: Record<string, string>) => void;
  inStock: boolean;
  sale: boolean;
  change: (key: string, value: string) => void;
  clear: () => void;
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <section className="border-t px-4">
      <button
        type="button"
        className="flex w-full items-center justify-between py-3 font-barlow-condensed text-base font-semibold tracking-wider uppercase"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {title}
        <ChevronDown
          className={"size-4 text-muted-foreground transition-transform " + (open ? "rotate-180" : "")}
        />
      </button>
      <div hidden={!open} className="pb-4">
        {children}
      </div>
    </section>
  );
}

function Categories({ categories, category, change }: Pick<Props, "categories" | "category" | "change">) {
  const rows = flattenCategories(categories);
  const [expanded, setExpanded] = useState(() => {
    const ids = new Set<string>();
    let selected = categories.find((c) => c.value === category);
    while (selected?.id && !ids.has(selected.id)) {
      ids.add(selected.id);
      selected = selected.parentId ? categories.find((c) => c.id === selected?.parentId) : undefined;
    }
    return ids;
  });
  const hidden = new Set<string>();
  const parents = new Set(categories.map((c) => c.parentId));
  return (
    <div className="-mx-2 space-y-0.5">
      {rows.map(({ cat, depth }) => {
        const id = cat.id;
        const show = !cat.parentId || !hidden.has(cat.parentId);
        const open = id && expanded.has(id);
        if (id && (!show || !open)) hidden.add(id);
        if (!show) return null;
        const active = cat.value === category;
        return (
          <div
            key={cat.value}
            style={{ marginLeft: Math.min(depth, 4) * 12 }}
            className={
              "flex items-center rounded-md text-sm " +
              (active ? "bg-primary/15 text-primary" : "hover:bg-secondary/70")
            }
          >
            <button
              type="button"
              aria-pressed={active}
              onClick={() => change("category", active ? "" : cat.value)}
              className={
                "flex min-w-0 flex-1 items-center gap-2 pl-2 text-left py-2 " +
                (depth ? "text-[13px] border-l border-border" : "font-medium")
              }
            >
              {cat.iconUrl && <img className="size-4" src={cat.iconUrl} alt="" />}
              <span className="flex-1 break-words min-w-0">{cat.label}</span>
              <span className="rounded bg-secondary px-1.5 text-xs tabular-nums text-muted-foreground">
                {cat.productCount}
              </span>
            </button>
            {id && parents.has(id) ? (
              <button
                type="button"
                className="p-2 hover:text-primary"
                aria-expanded={!!open}
                aria-label={(open ? "Collapse " : "Expand ") + cat.label}
                onClick={() => {
                  const next = new Set(expanded);
                  if (open) next.delete(id);
                  else next.add(id);
                  setExpanded(next);
                }}
              >
                <ChevronRight className={"size-4 transition-transform " + (open ? "rotate-90" : "")} />
              </button>
            ) : (
              <span className="w-8" />
            )}
          </div>
        );
      })}
    </div>
  );
}

function PriceRange({ minPrice, maxPrice, patch }: Pick<Props, "minPrice" | "maxPrice" | "patch">) {
  const [error, setError] = useState("");
  return (
    <form
      className="space-y-2"
      onChange={() => setError("")}
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        const min = String(form.get("minPrice") || "");
        const max = String(form.get("maxPrice") || "");
        if (min && max && Number(min) > Number(max)) return setError("Minimum must be below or equal to maximum.");
        patch({ minPrice: min, maxPrice: max });
      }}
    >
      <div className="flex gap-2">
        {(["minPrice", "maxPrice"] as const).map((key, i) => (
          <Input
            key={key}
            name={key}
            type="number"
            inputMode="decimal"
            min="0"
            max="9999999999"
            step="0.01"
            defaultValue={i ? maxPrice : minPrice}
            aria-label={i ? "Maximum price" : "Minimum price"}
            className="min-w-0 bg-background"
            placeholder={i ? "Max ₹" : "Min ₹"}
          />
        ))}
      </div>
      {error && (
        <p role="alert" className="text-xs text-red-400">
          {error}
        </p>
      )}
      <Button type="submit" variant="secondary" className="w-full text-primary">
        Apply price
      </Button>
    </form>
  );
}
function Fields({
  minPrice,
  maxPrice,
  patch,
  size,
  sizes,
  categories,
  brands,
  category,
  brand,
  search,
  vehicle,
  inStock,
  sale,
  change,
}: Props) {
  const [query, setQuery] = useState("");
  const matches = brands.filter((b) => b.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <>
      <div className="p-4 space-y-3">
        <div className="relative">
          <Search className="absolute top-3 left-3 size-4 text-muted-foreground" />
          <Input
            type="search"
            aria-label="Search products"
            placeholder="Search products"
            className="pl-9 bg-background"
            value={search}
            onChange={(e) => change("search", e.target.value)}
          />
        </div>
        <div className="flex flex-wrap justify-between gap-2 text-sm">
          {(
            [
              ["inStock", "In stock", inStock],
              ["sale", "On sale", sale],
            ] as const
          ).map(([key, label, on]) => (
            <label key={key} className="inline-flex items-center gap-2 cursor-pointer py-1">
              <Checkbox checked={on} onCheckedChange={(v) => change(key, v ? "true" : "")} />
              {label}
            </label>
          ))}
        </div>
      </div>
      <Section title="Price (₹)">
        <PriceRange key={minPrice + "-" + maxPrice} {...{ minPrice, maxPrice, patch }} />
      </Section>
      {(sizes.length > 0 || size) && (
        <Section title="Size">
          <div className="flex flex-wrap gap-1.5">
            {Array.from(new Set([...sizes, ...(size ? [size] : [])])).map((s) => (
              <button
                key={s}
                aria-pressed={size === s}
                className={
                  "min-w-10 h-10 rounded-md border text-sm px-2 " +
                  (s === size ? "bg-primary/15 text-primary border-primary" : "hover:border-primary")
                }
                onClick={() => change("size", s === size ? "" : s)}
              >
                {s}
              </button>
            ))}
          </div>
        </Section>
      )}
      <Section title="Vehicle compatibility">
        <form
          key={vehicle}
          className="relative"
          onSubmit={(e) => {
            e.preventDefault();
            change("vehicle", String(new FormData(e.currentTarget).get("vehicle") || "").trim());
          }}
        >
          <Bike className="absolute left-3 top-3 size-4 text-muted-foreground" />
          <Input
            aria-label="Vehicle type, make or model"
            name="vehicle"
            defaultValue={vehicle}
            placeholder="Type, make or model"
            className="bg-background pl-9 pr-10 text-sm"
          />
          <button
            className="absolute right-1 top-1 rounded-md bg-primary text-primary-foreground p-2 hover:bg-primary/90"
            aria-label="Apply vehicle filter"
            title="Apply vehicle filter"
          >
            <ArrowRight className="size-4" />
          </button>
        </form>
        <p className="text-xs mt-2 text-muted-foreground">Includes universal-fit products</p>
      </Section>
      {categories.length > 0 && (
        <Section title="Category">
          <Categories key={category + categories.length} {...{ categories, category, change }} />
        </Section>
      )}
      {brands.length > 0 && (
        <Section title="Brand">
          {brands.length > 5 && (
            <Input
              aria-label="Search brands"
              type="search"
              className="bg-background mb-2 h-9"
              placeholder="Search brands"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          )}
          <div className="max-h-52 overflow-y-auto">
            {matches.map((b) => (
              <button
                key={b}
                aria-pressed={brand === b}
                className={
                  "w-full flex items-center justify-between text-sm rounded-md px-2 py-2 " +
                  (brand === b ? "bg-primary/15 text-primary" : "hover:bg-secondary")
                }
                onClick={() => change("brand", brand === b ? "" : b)}
              >
                {b}
                {brand === b && <Check className="size-4" />}
              </button>
            ))}
            {!matches.length && <p className="text-sm text-muted-foreground">No matching brands</p>}
          </div>
        </Section>
      )}
    </>
  );
}

export function ProductFilters({
  open,
  setOpen,
  total,
  loading,
  children,
  ...props
}: Props & {
  open: boolean;
  setOpen: (open: boolean) => void;
  total: number;
  loading: boolean;
  children: ReactNode;
}) {
  const { vehicle, category, brand, search, inStock, sale, categories, change, clear } = props;
  const selected = [
    ["minPrice", props.minPrice ? "From ₹" + props.minPrice : ""],
    ["maxPrice", props.maxPrice ? "Up to ₹" + props.maxPrice : ""],
    ["size", props.size ? "Size " + props.size : ""],
    ["sale", sale ? "On sale" : ""],
    ["inStock", inStock ? "In stock" : ""],
    ["category", categories.find((c) => c.value === category)?.label || category],
    ["brand", brand],
    ["vehicle", vehicle ? "Vehicle: " + vehicle : ""],
    ["search", search ? "“" + search + "”" : ""],
  ].filter(([, label]) => label);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const heading = (
    <span className="flex items-center gap-2">
      <SlidersHorizontal className="size-4 text-primary" />
      Filters
      {selected.length > 0 && (
        <span className="rounded-full bg-primary/15 text-primary text-xs px-2 py-0.5 font-medium">
          {selected.length}
        </span>
      )}
    </span>
  );
  const reset = selected.length > 0 && (
    <button className="text-sm font-medium text-primary hover:underline" onClick={clear}>
      Clear all
    </button>
  );
  return (
    <>
      <aside
        aria-label="Product filters"
        className="hidden md:block w-[17rem] shrink-0 rounded-xl border bg-card self-start overflow-hidden"
      >
        <div className="flex justify-between items-center px-4 py-3 border-b">
          <h2 className="font-oswald uppercase text-lg">{heading}</h2>
          {reset}
        </div>
        <Fields {...props} />
      </aside>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            titleRef.current?.focus();
          }}
          side="left"
          className="w-[92vw] max-w-sm p-0 flex flex-col gap-0 bg-card z-[100]"
        >
          <div className="flex justify-between items-center pl-4 pr-14 py-3 border-b">
            <SheetTitle ref={titleRef} tabIndex={-1} className="font-oswald uppercase outline-none">
              {heading}
            </SheetTitle>
            {reset}
          </div>
          <div className="flex-1 overflow-y-auto">
            <Fields {...props} />
          </div>
          <div className="border-t p-4">
            <Button className="w-full" onClick={() => setOpen(false)}>
              {loading
                ? "Updating results…"
                : total
                  ? "Show " + total + (total === 1 ? " product" : " products")
                  : "No results · Close"}
            </Button>
          </div>
        </SheetContent>
      </Sheet>
      <div className="min-w-0 flex-1">
        {selected.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-4">
            {selected.map(([key, label]) => (
              <button
                key={key}
                onClick={() => change(key, "")}
                aria-label={"Remove " + label}
                className="inline-flex max-w-full items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-sm hover:border-primary"
              >
                <span className="truncate">{label}</span>
                <X className="size-3.5 shrink-0 text-primary" />
              </button>
            ))}
          </div>
        )}
        {children}
      </div>
    </>
  );
}
