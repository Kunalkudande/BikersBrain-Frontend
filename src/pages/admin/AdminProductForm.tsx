import {flattenCategories} from "@/lib/categoryTree";
import { useState, useCallback, useRef, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import { adminApi } from "@/lib/api";
import { getSpecConfig, getDetailFields, readProductDetails, type ProductDetail } from "@/lib/productDetails";
import { cn } from "@/lib/utils";
import {
  ArrowLeft,
  Save,
  Upload,
  X,
  Plus,
  Trash2,
  Star,
  ImageIcon,
  Package,
  Layers,
  Settings2,
  ChevronDown,
  Sparkles,
  Loader2,
  ArrowUp,
  ArrowDown,
} from "lucide-react";

import {
  Barcode,
  Options,
  action,
  control,
  blankVehicle,
  jpeg,
  type Fitment,
  type Axis,
  type VariantRow,
} from "./CatalogTools";
import { useDraft } from "./ListingDrafts";
interface SpecsState {
  features: string[];
}
interface ImgEntry {
  id: string;
  file?: File;
  preview: string;
  uploading?: boolean;
  isPrimary?: boolean;
  // existing (already uploaded) images
  imageId?: string;
  imageUrl?: string;
  existing?: boolean;
}

const uid = () => Math.random().toString(36).slice(2, 10);

/* ── Section accordion ── */
function Section({
  icon: Icon,
  title,
  desc,
  children,
  open: externalOpen,
  onToggle,
}: {
  icon: React.ElementType;
  title: string;
  desc?: string;
  children: React.ReactNode;
  open?: boolean;
  onToggle?: () => void;
}) {
  const [internalOpen, setInternalOpen] = useState(true);
  const open = externalOpen !== undefined ? externalOpen : internalOpen;
  const toggle = onToggle || (() => setInternalOpen((v) => !v));

  return (
    <div className="bg-white/[0.03] rounded-2xl border border-white/[0.07] overflow-hidden">
      <button
        type="button"
        aria-label={title}
        onClick={toggle}
        className="w-full flex items-center justify-between p-5 text-left hover:bg-white/[0.02] transition"
      >
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-orange-500/10 flex items-center justify-center">
            <Icon size={17} className="text-orange-500" />
          </div>
          <div>
            <h3 className="font-semibold text-white text-sm">{title}</h3>
            {desc && <p className="text-xs text-white/30 mt-0.5">{desc}</p>}
          </div>
        </div>
        <ChevronDown size={18} className={cn("text-white/30 transition-transform", open && "rotate-180")} />
      </button>
      {open && <div className="px-5 pb-5 pt-1 border-t border-white/[0.05]">{children}</div>}
    </div>
  );
}

/* ── Field wrappers ── */
const inputCls = (err?: boolean) =>
  cn(
    "w-full px-3.5 py-2.5 bg-[#1e1e1e] border rounded-xl text-sm text-white transition-all",
    "focus:outline-none focus:ring-2 focus:ring-orange-500/25 focus:border-orange-500/50",
    "placeholder:text-white/20",
    err ? "border-red-400/50 ring-1 ring-red-400/20" : "border-white/[0.08] hover:border-white/[0.15]",
  );

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-xs font-semibold text-white/50 uppercase tracking-wider mb-1.5">{label}</label>
      {children}
      {error && <p className="text-xs text-red-400 mt-1">{error}</p>}
    </div>
  );
}

/* ════════════════════════════════════════
   PAGE
   ════════════════════════════════════════ */
export default function AdminProductForm() {
  const navigate = useNavigate();
  const { slug } = useParams<{ slug?: string }>();
  const isEdit = Boolean(slug);
  const { toast } = useToast();

  /* ── Dynamic categories from DB ── */
  const [apiCategories, setApiCategories] = useState<
    {
      templateFields?: string[];
      id: string;
      value: string;
      label: string;
      group: string;
      description: string | null;
      isActive: boolean;
      parentId: string | null;
      sortOrder: number;
      groupSortOrder: number;
    }[]
  >([]);

  useEffect(() => {
    adminApi
      .getCategories()
      .then((res) => setApiCategories(((res as any).data || []).filter((c: any) => c.isActive)))
      .catch(() => {});
  }, []);

  // Build grouped structure from API with nesting support
  const categoryGroups = (() => {
    if (apiCategories.length === 0) return [];
    const grouped: Record<string, typeof apiCategories> = {};
    const groupSortMap: Record<string, number> = {};
    for (const c of apiCategories) {
      if (!grouped[c.group]) {
        grouped[c.group] = [];
        groupSortMap[c.group] = c.groupSortOrder;
      }
      grouped[c.group].push(c);
    }
    return Object.entries(grouped)
      .sort(([a], [b]) => (groupSortMap[a] ?? 0) - (groupSortMap[b] ?? 0) || a.localeCompare(b))
      .map(([group, items]) => {
        return {group,items:flattenCategories(items).map(({cat,depth,path})=>({...cat,depth,path}))};
      });
  })();

  /* ── Load existing product for edit ── */
  const [productId, setProductId] = useState<string | null>(null);
  const [loadingProduct, setLoadingProduct] = useState(isEdit);

  /* ── Form state ── */
  const [name, setName] = useState("");
  const [brand, setBrand] = useState("");
  const [category, setCategory] = useState("");

  // Find the group for the currently selected category
  const selectedGroup = (() => {
    for (const g of categoryGroups) {
      if (g.items.some((c) => c.value === category)) return g.group;
    }
    return "";
  })();

  // Get the spec config for the current category's group
  const specConfig = getSpecConfig(selectedGroup, category);
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [discountPrice, setDiscountPrice] = useState("");
  const [stock, setStock] = useState("");
  const [lowStockThreshold, setLowStockThreshold] = useState("5");
  const [sku, setSku] = useState("");
  const [customSku, setCustomSku] = useState(false);
  const [skuSuffix] = useState(() =>
    Array.from(crypto.getRandomValues(new Uint8Array(6)), (byte) => byte.toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase(),
  );
  const skuPart = (text: string, max: number) =>
    text
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, max)
      .replace(/-$/g, "");
  const automaticSku = name.trim()
    ? `BB-${skuPart(brand, 10) || "PRD"}-${skuPart(name, 16) || "ITEM"}-${skuSuffix}`
    : "";
  const effectiveSku = isEdit || customSku ? sku.trim() : automaticSku;

  const [images, setImages] = useState<ImgEntry[]>([]);
  const [specs, setSpecs] = useState<SpecsState>({ features: [] });
  const [detailsByCategory, setDetailsByCategory] = useState<Record<string, ProductDetail[]>>({});
  const details = detailsByCategory[category] || [];
  const detailFields = getDetailFields(selectedGroup, category);
  for (const label of apiCategories.find((c) => c.value === category)?.templateFields || [])
    if (!detailFields.some((f) => f.label === label)) detailFields.push({ label });
  const setDetails = (next: ProductDetail[]) => setDetailsByCategory((prev) => ({ ...prev, [category]: next }));
  const setDetailValue = (label: string, value: string) => {
    if (!value.trim()) {
      setDetails(details.filter((detail) => detail.custom || detail.label !== label));
      return;
    }
    const index = details.findIndex((detail) => !detail.custom && detail.label === label);
    setDetails(
      index < 0
        ? [...details, { label, value }]
        : details.map((detail, i) => (i === index ? { ...detail, value } : detail)),
    );
  };
  const [newFeature, setNewFeature] = useState("");
  const [variants, setVariants] = useState<VariantRow[]>([]);

  /* ── UI state ── */
  const [specsOpen, setSpecsOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [autofilling, setAutofilling] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  /* ── Load product on edit ── */
  useEffect(() => {
    if (!isEdit || !slug) return;
    (async () => {
      try {
        const res = await adminApi.getProductBySlug(slug);
        const p = (res as any).data;
        setProductId(p.id);
        setActive(p.isActive ?? true);
        setFitment(p.fitment || []);
        setExtra({
          unit: p.unit || "",
          barcode: p.barcode || "",
          seoTitle: p.seoTitle || "",
          seoDescription: p.seoDescription || "",
          keywords: p.keywords || "",
        });
        setName(p.name || "");
        setBrand(p.brand || "");
        setCategory(p.category || "");
        setDescription(p.description || "");
        setPrice(p.price ? String(Number(p.price)) : "");
        setDiscountPrice(p.discountPrice ? String(Number(p.discountPrice)) : "");
        setStock(p.stock !== undefined ? String(p.stock) : "");
        setSku(p.sku || "");
        setLowStockThreshold(String(p.lowStockThreshold ?? 5));

        if (p.specifications) {
          setDetailsByCategory({ [p.category]: readProductDetails(p.specifications, "", p.category) });
          setSpecs({ features: p.specifications.features || [] });
        }

        if (p.variants?.length) {
          setVariants(
            p.variants.map((v: any) => ({
              id: uid(),
              variantId: v.id,
              options: v.options || [],
              sku: v.sku,
              imageId: p.images?.[v.imageIndex]?.id,
              size: v.size || "M",
              color: v.color || "Matt Black",
              stock: String(v.stock ?? 0),
              additionalPrice: String(Number(v.additionalPrice) || 0),
            })),
          );
        }

        if (p.images?.length) {
          setImages(
            p.images.map((img: any) => ({
              id: img.id,
              imageId: img.id,
              imageUrl: img.imageUrl,
              preview: img.imageUrl,
              isPrimary: img.isPrimary,
              existing: true,
            })),
          );
        }
      } catch {
        toast({ title: "Failed to load product", variant: "destructive" });
        navigate("/admin/products");
      } finally {
        setLoadingProduct(false);
      }
    })();
  }, [slug, isEdit]);

  /* ── AI Autofill ── */
  const [extra, setExtra] = useState({
    unit: "",
    barcode: new URLSearchParams(location.search).get("barcode") || "",
    seoTitle: "",
    seoDescription: "",
    keywords: "",
  });
  const [fitment, setFitment] = useState<Fitment>([]);
  const [axes, setAxes] = useState<Axis[]>([{ name: "", values: "" }]);
  const [preview, setPreview] = useState(false);
  const [suggestion, suggest] = useState<any>(null);
  const [basicOpen, setBasicOpen] = useState(true);
  const [newCategory, setNewCategory] = useState("");
  const [newParent,setNewParent]=useState("");
  const [groupName, setGroupName] = useState("");
  const [isActive, setActive] = useState(true);
  const [brands, setBrands] = useState<string[]>([]);
  useEffect(() => {
    adminApi
      .catalogBrands()
      .then((r) => setBrands(r.data))
      .catch(() => {});
  }, []);
  const draft = useDraft(
    !isEdit,
    {
      name,
      brand,
      category,
      description,
      price,
      discountPrice,
      stock,
      lowStockThreshold,
      sku,
      customSku,
      images,
      specs,
      detailsByCategory,
      variants,
      extra,
      fitment,
      axes,
      isActive,
    },
    (d) => {
      setName(d.name);
      setBrand(d.brand);
      setCategory(d.category);
      setDescription(d.description);
      setPrice(d.price);
      setDiscountPrice(d.discountPrice);
      setStock(d.stock);
      setLowStockThreshold(d.lowStockThreshold);
      setSku(d.sku);
      setCustomSku(d.customSku);
      setImages(d.images.map((i) => (i.file ? { ...i, preview: URL.createObjectURL(i.file) } : i)));
      setSpecs(d.specs);
      setDetailsByCategory(d.detailsByCategory);
      setVariants(d.variants);
      setExtra(d.extra);
      setFitment(d.fitment);
      setAxes(d.axes);
      setActive(d.isActive);
    },
    saving,
  );
  const totalStock = variants.length ? String(variants.reduce((n, v) => n + Number(v.stock), 0)) : stock;
  const sortedImages = [...images].sort((a, b) => Number(!!b.isPrimary) - Number(!!a.isPrimary));
  const handleAutofill = async () => {
    if (name.trim().length < 3 && !images.some((i) => i.file)) {
      toast({ title: "Enter a name or add a new photo first" });
      return;
    }
    setAutofilling(true);
    try {
      const photos = await Promise.all(
        images
          .filter((i) => i.file)
          .slice(0, 3)
          .map((i) => jpeg(i.file!)),
      );
      suggest((await adminApi.autofill(name.trim(), category || undefined, photos)).data);
    } catch (e) {
      toast({ title: "AI suggestions unavailable", description: (e as Error).message, variant: "destructive" });
    } finally {
      setAutofilling(false);
    }
  };
  function applySuggestions() {
    const d = suggestion;
    const target = category || apiCategories.find((c) => c.value === d.category)?.value || "";
    if (!target && d.details?.length) {
      toast({ title: "Choose or create a category before applying these details" });
      return;
    }
    setCategory(target);
    setName(name || d.name || "");
    setBrand(brand || d.brand || "");
    setDescription(description || d.description || "");
    setExtra({
      ...extra,
      unit: extra.unit || d.unit || "",
      seoTitle: extra.seoTitle || d.seoTitle || "",
      seoDescription: extra.seoDescription || d.seoDescription || "",
      keywords: extra.keywords || d.keywords || "",
    });
    if (!specs.features.length) setSpecs({ features: d.features || [] });
    if (d.options?.length && !axes.some((a) => a.name || a.values))
      setAxes(d.options.map((a: any) => ({ name: a.name, values: a.values.join(", ") })));
    const next = [...details];
    for (const detail of d.details || [])
      if (!next.some((v) => v.label.toLowerCase() === detail.label.toLowerCase())) next.push(detail);
    setDetailsByCategory((prev) => ({ ...prev, [target]: next }));
    suggest(null);
    setSpecsOpen(true);
  }
  async function createCategory() {
    if (!newCategory.trim()) return;
    try {
      const res = await adminApi.createCategory({
        value: newCategory.replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "") || "CATEGORY_" + Date.now(),
        label: newCategory.trim(),
        group: apiCategories.find(c=>c.id===newParent)?.group || groupName.trim() || "Other", parentId:newParent||null,
      });
      const c = res.data as (typeof apiCategories)[number];
      setApiCategories((prev) => [...prev, c]);
      setCategory(c.value);
      setNewCategory("");
      setGroupName("");setNewParent("");
    } catch (e) {
      toast({ title: (e as Error).message, variant: "destructive" });
    }
  }
  async function saveTemplate() {
    const fields: string[] = [
      ...new Set([...detailFields.map((f) => f.label), ...details.map((d) => d.label.trim()).filter(Boolean)]),
    ];
    try {
      await adminApi.saveTemplate(category, fields);
      setApiCategories((prev) => prev.map((c) => (c.value === category ? { ...c, templateFields: fields } : c)));
      toast({ title: "Category template saved" });
    } catch (e) {
      toast({ title: (e as Error).message, variant: "destructive" });
    }
  }
  /* ── Image handling ── */
  const addFiles = useCallback(
    (files: FileList | null) => {
      if (!files) return;
      if (images.length + files.length > 10) {
        toast({ title: "Use up to ten photos", variant: "destructive" });
        return;
      }
      const incoming: ImgEntry[] = [];
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        if (!f.type.startsWith("image/")) continue;
        if (f.size > 5 * 1024 * 1024) {
          toast({ title: `${f.name} exceeds 5 MB`, variant: "destructive" });
          continue;
        }
        incoming.push({
          id: uid(),
          file: f,
          preview: URL.createObjectURL(f),
          isPrimary: images.length === 0 && i === 0,
        });
      }
      setImages((prev) => {
        const combined = [...prev, ...incoming];
        // Ensure at least one primary
        if (!combined.some((img) => img.isPrimary) && combined.length > 0) combined[0].isPrimary = true;
        return combined;
      });
    },
    [images.length, toast],
  );

  const removeImage = async (entry: ImgEntry) => {
    if (entry.existing && productId && entry.imageId) {
      try {
        await adminApi.deleteImage(productId, entry.imageId);
        toast({ title: "Image deleted" });
      } catch (e: any) {
        toast({ title: "Failed to delete image", description: e.message, variant: "destructive" });
        return;
      }
    }
    setImages((prev) => {
      const remaining = prev.filter((i) => i.id !== entry.id);
      if (remaining.length > 0 && !remaining.some((i) => i.isPrimary)) remaining[0].isPrimary = true;
      return remaining;
    });
  };

  const setPrimary = async (entry: ImgEntry) => {
    setImages((prev) => prev.map((i) => ({ ...i, isPrimary: i.id === entry.id })));
  };

  const moveImage = (entryId: string, direction: "up" | "down") => {
    setImages((prev) => {
      const idx = prev.findIndex((i) => i.id === entryId);
      if (idx === -1) return prev;
      const swapWith = direction === "up" ? idx - 1 : idx + 1;
      if (swapWith < 0 || swapWith >= prev.length) return prev;
      const next = [...prev];
      [next[idx], next[swapWith]] = [next[swapWith], next[idx]];
      return next;
    });
  };

  /* ── Validation ── */
  const validate = (): boolean => {
    const e: Record<string, string> = {};
    if (!name || name.length < 3) e.name = "Min 3 characters";
    if (!brand) e.brand = "Required";
    if (!category) e.category = "Required";
    if (!description || description.length < 20) e.description = "Min 20 characters";
    if (!price || parseFloat(price) <= 0) e.price = "Enter a valid price";
    if (discountPrice && parseFloat(discountPrice) >= parseFloat(price))
      e.discountPrice = "Must be less than price";
    if (
      Array.isArray(fitment) &&
      fitment.some(
        (v) =>
          !v.type.trim() ||
          !v.make.trim() ||
          !v.model.trim() ||
          [v.from, v.to].some((y) => y && !/^[0-9]{4}$/.test(y)) ||
          (v.from && v.to && v.from > v.to),
      )
    )
      e.fitment = "Enter a vehicle type, make, model and valid years.";
    if (variants.some((v) => !v.color.trim() || !/^\d+$/.test(v.stock) || Number(v.additionalPrice) < 0)) {
      e.options = "Review variation labels, stock and prices.";
      setOptionsOpen(true);
    }
    if (!/^\d+$/.test(totalStock)) e.stock = "Enter valid stock (≥ 0)";
    if (!/^\d+$/.test(lowStockThreshold) || Number(lowStockThreshold) > 1000000)
      e.lowStockThreshold = "Enter a whole number from 0 to 1,000,000";
    if (!effectiveSku || effectiveSku.length < 3) e.sku = "Min 3 characters";
    const nonEmptyDetails = details.filter((detail) => detail.label.trim() || detail.value.trim());
    const labels = nonEmptyDetails.map((detail) => detail.label.trim().toLowerCase());
    if (nonEmptyDetails.some((detail) => !detail.label.trim() || !detail.value.trim()))
      e.details = "Enter both a name and value, or remove the unfinished detail.";
    else if (new Set(labels).size !== labels.length) e.details = "Each detail must have a unique name.";
    else if (
      nonEmptyDetails.length > 50 ||
      nonEmptyDetails.some((detail) => detail.label.trim().length > 100 || detail.value.trim().length > 1000)
    )
      e.details = "Use up to 50 details, with names under 100 characters and values under 1,000 characters.";
    setErrors(e);
    if (Object.keys(e).length > 0) {
      setBasicOpen(true);
      if (e.details) setSpecsOpen(true);
      toast({ title: "Fix the highlighted errors", variant: "destructive" });
    }
    return Object.keys(e).length === 0;
  };

  /* ── Submit ── */
  const handleSubmit = async (another = false) => {
    if (saving || !validate()) return;
    setSaving(true);

    try {
      const payload: Record<string, unknown> = {
        name,
        brand,
        category,
        description,
        ...extra,
        unit: extra.unit.trim() || null,
        barcode: extra.barcode.trim() || null,
        fitment,
        isActive,
        price: parseFloat(price),
        stock: Number(totalStock),
        sku: effectiveSku,
        lowStockThreshold: Number(lowStockThreshold),
      };
      payload.discountPrice = discountPrice ? parseFloat(discountPrice) : null;

      // An explicit empty list clears details without restoring legacy values.
      payload.specifications = {
        details: details
          .filter((detail) => detail.label.trim() && detail.value.trim())
          .map((detail) => ({ label: detail.label.trim(), value: detail.value.trim() })),
        features: specs.features,
        certifications: [],
        weight: "N/A",
        material: "N/A",
        visorType: "N/A",
        ventilation: false,
      };

      if (variants.length > 0 || isEdit) {
        payload.variants = variants.map((v) => ({
          ...(v.variantId ? { id: v.variantId } : {}),
          size: v.size,
          color: v.color,
          options: v.options,
          sku: v.sku?.trim() || undefined,
          imageIndex:
            v.imageId && sortedImages.some((i) => i.id === v.imageId)
              ? sortedImages.findIndex((i) => i.id === v.imageId)
              : null,
          stock: parseInt(v.stock) || 0,
          additionalPrice: parseFloat(v.additionalPrice) || 0,
        }));
      }

      let pid = productId;

      if (isEdit && pid) {
        await adminApi.updateProduct(pid, payload);
        toast({ title: "Product updated" });
      } else {
        const res = await adminApi.createProduct(payload);
        pid = (res as any).data?.id;
        toast({ title: "Product created" });
      }

      // Upload new (non-existing) images
      const newImgs = images.filter((i) => !i.existing && i.file);
      let allServerImages: { id: string; imageUrl: string }[] = [];
      if (pid && newImgs.length > 0) {
        const fd = new FormData();
        newImgs.forEach((i) => i.file && fd.append("images", i.file));
        try {
          const uploadRes = await adminApi.uploadImages(pid, fd);
          allServerImages = ((uploadRes as any).data?.images || []) as { id: string; imageUrl: string }[];
          toast({ title: `${newImgs.length} image(s) uploaded` });
        } catch (e: any) {
          toast({
            title: "Product saved without the new photos",
            description: "Open the saved product to retry the upload.",
            variant: "destructive",
          });
          if (!isEdit) await draft.clear();
          navigate("/admin/products");
          return;
        }
      }

      // Persist image sequence + primary selection for both existing and newly uploaded images.
      if (pid && images.length > 0) {
        const orderedImageIds: string[] = [];
        const newImageIdByLocalId = new Map<string, string>();

        if (allServerImages.length > 0 && newImgs.length > 0) {
          const newestUploaded = allServerImages.slice(-newImgs.length);
          newImgs.forEach((localEntry, idx) => {
            const serverImage = newestUploaded[idx];
            if (serverImage?.id) {
              newImageIdByLocalId.set(localEntry.id, serverImage.id);
            }
          });
        }

        for (const img of images) {
          if (img.existing && img.imageId) {
            orderedImageIds.push(img.imageId);
            continue;
          }
          const mappedId = newImageIdByLocalId.get(img.id);
          if (mappedId) {
            orderedImageIds.push(mappedId);
          }
        }

        const primary = images.find((img) => img.isPrimary);
        const primaryImageId =
          primary?.existing && primary.imageId
            ? primary.imageId
            : primary
              ? newImageIdByLocalId.get(primary.id)
              : undefined;

        if (orderedImageIds.length > 0) {
          try {
            await adminApi.reorderImages(pid, orderedImageIds, primaryImageId);
          } catch {
            toast({
              title: "Image order not saved",
              description: "Product was saved, but image sequence update failed.",
              variant: "destructive",
            });
          }
        }
      }

      if (!isEdit) await draft.clear();
      if (another) window.location.assign("/admin/products/new");
      else navigate("/admin/products");
    } catch (e: any) {
      toast({ title: isEdit ? "Update failed" : "Create failed", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  if (loadingProduct) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0d0d0d]">
        <div className="flex items-center gap-3 text-white/40">
          <Loader2 size={22} className="animate-spin" />
          <span>Loading product...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      {/* Sticky top bar */}
      <div className="sticky top-0 z-30 bg-[#0d0d0d]/90 backdrop-blur-xl border-b border-white/[0.06]">
        <div className="px-4 lg:px-8 py-3.5 flex flex-wrap gap-2 items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate("/admin/products")}
              className="p-2 rounded-lg hover:bg-white/[0.04] text-white/40 hover:text-white transition"
            >
              <ArrowLeft size={18} />
            </button>
            <div>
              <h1 className="font-oswald font-bold text-lg text-white leading-tight">
                {isEdit ? "Edit Product" : "Add Product"}
              </h1>
              {isEdit && <p className="text-xs text-white/30 leading-none mt-0.5">{name}</p>}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* AI Autofill */}
            <button
              type="button"
              aria-label="AI suggestions"
              disabled={autofilling}
              onClick={handleAutofill}
              className={cn(
                "flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold border transition-all",
                "bg-violet-500/10 border-violet-500/20 text-violet-400 hover:bg-violet-500/20",
                autofilling && "opacity-60 cursor-wait",
              )}
            >
              {autofilling ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
              <span className="hidden sm:inline">{autofilling ? "AI filling..." : "AI Autofill"}</span>
            </button>

            {/* Save */}
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSubmit()}
              className={cn(
                "flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all shadow-lg",
                "bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white shadow-orange-500/25",
                saving && "opacity-70 cursor-wait",
              )}
            >
              {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
              {isEdit ? "Save Changes" : "Create Product"}
            </button>
          </div>
        </div>
      </div>
      {/* Content */}
      <div className="max-w-4xl mx-auto px-5 lg:px-8 py-8 space-y-5">
        {!isEdit && (
          <div className="flex items-center justify-between text-xs text-white/60">
            <span>{draft.status || "New listings autosave in this browser"}</span>
            <button onClick={() => setPreview(true)} className={action}>
              Preview
            </button>
          </div>
        )}
        {errors.options && (
          <p role="alert" className="text-red-400">
            {errors.options}
          </p>
        )}
        {suggestion && (
          <div className="rounded-xl border border-orange-400/40 p-5 text-sm space-y-2">
            <h2 className="font-semibold text-orange-400">Review AI suggestions</h2>
            <p>Verify every claim before publishing. Prices and inventory stay under your control.</p>
            {Object.entries(suggestion).map(
              ([key, value]) =>
                value && (
                  <p key={key}>
                    <b>{key}</b> ·{" "}
                    {Array.isArray(value)
                      ? value
                          .map((v) =>
                            typeof v === "string"
                              ? v
                              : v.label
                                ? v.label + " " + v.value
                                : v.name + " " + v.values.join(", "),
                          )
                          .join(" · ")
                      : String(value)}
                  </p>
                ),
            )}
            <button className={action} onClick={applySuggestions}>
              Fill empty fields
            </button>{" "}
            <button onClick={() => suggest(null)}>Dismiss</button>
          </div>
        )}
        {/* ──────── IMAGES ──────── */}
        {
          <Section
            icon={ImageIcon}
            title="Product Images"
            desc="Add up to 10 photos. AI uses the first three new uploads."
          >
            {/* Drop zone */}
            <div
              onDrop={(e) => {
                e.preventDefault();
                addFiles(e.dataTransfer.files);
              }}
              onDragOver={(e) => e.preventDefault()}
              onClick={() => fileInputRef.current?.click()}
              className="mt-4 border-2 border-dashed border-white/[0.1] hover:border-orange-500/40 rounded-2xl p-4 text-center cursor-pointer transition-all group"
            >
              <Upload size={24} className="mx-auto text-white/20 group-hover:text-orange-500/50 transition mb-2" />
              <p className="text-sm font-medium text-white/40 group-hover:text-white/60 transition">
                Drag & drop images here, or <span className="text-orange-500">click to select</span>
              </p>
              <p className="text-xs text-white/20 mt-1">PNG, JPG, WebP · Max 5 MB each</p>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => addFiles(e.target.files)}
              />
            </div>

            {/* Image grid */}
            {images.length > 0 && (
              <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {images.map((img, idx) => (
                  <div key={img.id} className="relative group rounded-xl overflow-hidden bg-white/5 aspect-square">
                    <img src={img.preview} alt="Preview" className="w-full h-full object-cover" />
                    {/* Overlay */}
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          moveImage(img.id, "up");
                        }}
                        className="p-1.5 rounded-lg bg-white/80 hover:bg-white text-black transition disabled:opacity-40"
                        title="Move up"
                        disabled={idx === 0}
                      >
                        <ArrowUp size={13} />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          moveImage(img.id, "down");
                        }}
                        className="p-1.5 rounded-lg bg-white/80 hover:bg-white text-black transition disabled:opacity-40"
                        title="Move down"
                        disabled={idx === images.length - 1}
                      >
                        <ArrowDown size={13} />
                      </button>
                      {!img.isPrimary && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setPrimary(img);
                          }}
                          className="p-1.5 rounded-lg bg-amber-500/80 hover:bg-amber-500 text-white transition"
                          title="Set as primary"
                        >
                          <Star size={13} />
                        </button>
                      )}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          removeImage(img);
                        }}
                        className="p-1.5 rounded-lg bg-red-500/80 hover:bg-red-500 text-white transition"
                        title="Remove"
                      >
                        <X size={13} />
                      </button>
                    </div>
                    {/* Primary badge */}
                    {img.isPrimary && (
                      <div className="absolute top-1.5 left-1.5 flex items-center gap-1 px-2 py-0.5 bg-amber-500 rounded-md text-[10px] font-bold text-white">
                        <Star size={9} className="fill-white" /> Primary
                      </div>
                    )}
                    {/* Existing badge */}
                    {img.existing && (
                      <div className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 bg-emerald-500/80 rounded text-[9px] font-semibold text-white">
                        Saved
                      </div>
                    )}
                    <div className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 bg-black/60 rounded text-[9px] font-semibold text-white">
                      #{idx + 1}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {images.length === 0 && <p className="mt-3 text-center text-xs text-white/20">No images added yet</p>}
          </Section>
        }

        {/* ──────── BASIC INFO ──────── */}
        {
          <Section
            icon={Package}
            title="Basic Info"
            open={basicOpen}
            onToggle={() => setBasicOpen(!basicOpen)}
            desc="Core product details and pricing"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
              <div className="sm:col-span-2">
                <Field label="Product Name *" error={errors.name}>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className={inputCls(!!errors.name)}
                    placeholder="e.g. Product name"
                  />
                </Field>
              </div>

              <Field label="Brand *" error={errors.brand}>
                <input
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  className={inputCls(!!errors.brand)}
                  list={brands.length ? "brands" : undefined}
                  placeholder="e.g. Brand name"
                />
              </Field>

              <datalist id="brands">
                {brands.map((b) => (
                  <option value={b} key={b} />
                ))}
              </datalist>
              <Field label="Category *" error={errors.category}>
                <select
                  aria-label="Category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className={inputCls(!!errors.category)}
                >
                  <option value="">Select a category...</option>
                  {categoryGroups.map((g) => (
                    <optgroup key={g.group} label={`── ${g.group} ──`}>
                      {g.items.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.path}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                <details className="mt-2 text-sm text-orange-400">
                  <summary className="cursor-pointer">New category</summary>
                  <input
                    placeholder="Category name"
                    className={control}
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                  />
                  <select className={control} aria-label="Parent category" value={newParent} onChange={e=>setNewParent(e.target.value)}>
                    <option value="">Top-level category</option>
                    {categoryGroups.map(g=><optgroup label={g.group} key={g.group}>{g.items.map(c=><option key={c.id} value={c.id}>Under {c.path}</option>)}</optgroup>)}
                  </select>
                  <input
                    disabled={!!newParent}
                    placeholder="Group (optional)"
                    className={control}
                    value={groupName}
                    onChange={(e) => setGroupName(e.target.value)}
                  />
                  <button className={action} onClick={createCategory}>
                    Create category
                  </button>
                </details>
              </Field>

              <Field label="Sold by">
                <input
                  className={control}
                  aria-label="Sold by"
                  list="units"
                  placeholder="Piece, pair, litre or any unit"
                  value={extra.unit}
                  onChange={(e) => setExtra({ ...extra, unit: e.target.value })}
                />
                <datalist id="units">
                  {["Piece", "Pair", "Kit", "Set", "Litre", "Pack", "Metre"].map((u) => (
                    <option key={u}>{u}</option>
                  ))}
                </datalist>
              </Field>

              <Field label="Stock *" error={errors.stock}>
                <input
                  type="number"
                  min="0"
                  readOnly={!!variants.length}
                  value={totalStock}
                  onChange={(e) => setStock(e.target.value)}
                  className={inputCls(!!errors.stock)}
                  placeholder="e.g. 50"
                />
              </Field>

              <Field label="MRP (₹) *" error={errors.price}>
                <input
                  type="number"
                  min="0"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className={inputCls(!!errors.price)}
                  placeholder="e.g. 2999"
                />
              </Field>

              <Field label="Selling price (₹) · optional" error={errors.discountPrice}>
                <input
                  type="number"
                  min="0"
                  value={discountPrice}
                  onChange={(e) => setDiscountPrice(e.target.value)}
                  className={inputCls(!!errors.discountPrice)}
                  placeholder="Leave blank if no discount"
                />
                {Number(discountPrice) > 0 && Number(price) > Number(discountPrice) && (
                  <small className="text-emerald-400">
                    {Math.round(100 * (1 - Number(discountPrice) / Number(price)))}% off
                  </small>
                )}
              </Field>

              <div className="sm:col-span-2">
                <Field label="Description *" error={errors.description}>
                  <textarea
                    rows={5}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className={cn(inputCls(!!errors.description), "resize-none")}
                    placeholder="Detailed product description (min 20 characters)..."
                  />
                  <p className="text-[11px] text-white/20 mt-1 text-right">{description.length} chars</p>
                </Field>
              </div>
            </div>
          </Section>
        }

        <details
          className="rounded-2xl bg-white/[.03] p-5 border border-white/10"
          open={errors.sku || errors.lowStockThreshold || extra.barcode ? true : undefined}
        >
          <summary className="cursor-pointer text-sm font-semibold">
            Inventory · SKU, barcode and stock alerts
          </summary>
          <div className="grid sm:grid-cols-2 gap-4 mt-4">
            <Field label="SKU" error={errors.sku}>
              <input
                aria-label="SKU"
                value={effectiveSku}
                onChange={(e) => {
                  setCustomSku(true);
                  setSku(e.target.value);
                }}
                className={inputCls(!!errors.sku)}
                placeholder="Generated from product name"
              />
              <p className="text-[11px] text-white/40 mt-1">
                {isEdit
                  ? "Existing SKU is preserved when product details change."
                  : "Generated automatically. You can enter your own SKU."}
              </p>
              {!isEdit && customSku && (
                <button
                  type="button"
                  onClick={() => {
                    setCustomSku(false);
                    setErrors((prev) => ({ ...prev, sku: "" }));
                  }}
                  className="mt-1 text-xs text-orange-400"
                >
                  Use automatic SKU
                </button>
              )}
            </Field>
            <Field label="Low-stock alert level" error={errors.lowStockThreshold}>
              <input
                aria-label="Low-stock alert level"
                type="number"
                min="0"
                max="1000000"
                step="1"
                value={lowStockThreshold}
                onChange={(e) => setLowStockThreshold(e.target.value)}
                className={inputCls(!!errors.lowStockThreshold)}
              />
              <p className="text-[11px] text-white/40 mt-1">
                Alert when stock reaches this level or below. Applies to each variant. Set 0 for out-of-stock
                alerts only.
              </p>
            </Field>
            <Field label="Barcode">
              <div className="flex gap-2">
                <input
                  aria-label="Barcode"
                  className={control}
                  placeholder="Scan or type barcode"
                  value={extra.barcode}
                  onChange={(e) => setExtra({ ...extra, barcode: e.target.value })}
                />
                <Barcode onRead={(barcode) => setExtra({ ...extra, barcode })} />
              </div>
            </Field>
          </div>
        </details>
        {/* ──────── SPECIFICATIONS ──────── */}
        {
          <Section
            icon={Settings2}
            title="Extra Details"
            open={specsOpen}
            onToggle={() => setSpecsOpen(!specsOpen)}
            desc="Optional information specific to this product"
          >
            {!category ? (
              <p className="mt-4 text-sm text-amber-400">
                Select a category in Basic Info to see relevant fields.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                <p className="sm:col-span-2 text-sm text-white/50">
                  {specConfig.desc}. Leave anything you cannot confirm blank.
                </p>
                {errors.details && (
                  <p role="alert" className="sm:col-span-2 text-sm text-red-400">
                    {errors.details}
                  </p>
                )}
                {detailFields.map((field) => {
                  const value =
                    details.find((detail) => !detail.custom && detail.label === field.label)?.value || "";
                  return (
                    <Field key={field.label} label={field.label}>
                      {field.options ? (
                        <select
                          aria-label={field.label}
                          value={value}
                          onChange={(e) => setDetailValue(field.label, e.target.value)}
                          className={inputCls()}
                        >
                          <option value="">Not specified</option>
                          {!field.options.includes(value) && value && <option value={value}>{value}</option>}
                          {field.options.map((option) => (
                            <option key={option} value={option}>
                              {option}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          aria-label={field.label}
                          value={value}
                          onChange={(e) => setDetailValue(field.label, e.target.value)}
                          className={inputCls()}
                          placeholder={field.placeholder || "Optional"}
                          maxLength={1000}
                        />
                      )}
                    </Field>
                  );
                })}
                <div className="sm:col-span-2 space-y-3">
                  <button className={action} onClick={saveTemplate}>
                    Save field names as category template
                  </button>
                  <h4 className="text-sm text-white/70">Other details</h4>
                  {details.map((detail, index) =>
                    !detail.custom && detailFields.some((field) => field.label === detail.label) ? null : (
                      <div key={index} className="flex gap-2">
                        <input
                          aria-label={`Detail ${index + 1} name`}
                          className={inputCls()}
                          placeholder="e.g. Warranty"
                          maxLength={100}
                          value={detail.label}
                          onChange={(e) =>
                            setDetails(
                              details.map((row, i) => (i === index ? { ...row, label: e.target.value } : row)),
                            )
                          }
                        />
                        <input
                          aria-label={`Detail ${index + 1} value`}
                          className={inputCls()}
                          placeholder="e.g. 1 year"
                          maxLength={1000}
                          value={detail.value}
                          onChange={(e) =>
                            setDetails(
                              details.map((row, i) => (i === index ? { ...row, value: e.target.value } : row)),
                            )
                          }
                        />
                        <button
                          type="button"
                          aria-label={`Remove ${detail.label || "detail"}`}
                          className="p-2 text-white/40 hover:text-red-400"
                          onClick={() => setDetails(details.filter((_, i) => i !== index))}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    ),
                  )}
                  <button
                    type="button"
                    disabled={details.length >= 50}
                    className="flex items-center gap-2 text-sm text-orange-400 disabled:opacity-50"
                    onClick={() => setDetails([...details, { label: "", value: "", custom: true }])}
                  >
                    <Plus size={15} /> Add another detail
                  </button>
                </div>
                {/* Features */}
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-white/50 uppercase tracking-wider mb-2">
                    Key Features
                  </label>
                  <div className="flex gap-2 mb-3">
                    <input
                      value={newFeature}
                      onChange={(e) => setNewFeature(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          if (newFeature.trim()) {
                            setSpecs((p) => ({ ...p, features: [...p.features, newFeature.trim()] }));
                            setNewFeature("");
                          }
                        }
                      }}
                      className={cn(inputCls(), "flex-1")}
                      placeholder="e.g. Add a key feature or highlight"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (newFeature.trim()) {
                          setSpecs((p) => ({ ...p, features: [...p.features, newFeature.trim()] }));
                          setNewFeature("");
                        }
                      }}
                      className="px-4 py-2.5 bg-orange-500 hover:bg-orange-600 rounded-xl text-sm font-semibold text-white transition"
                    >
                      <Plus size={15} />
                    </button>
                  </div>
                  {specs.features.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {specs.features.map((f, i) => (
                        <span
                          key={i}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/5 border border-white/[0.07] rounded-lg text-xs text-white/60"
                        >
                          {f}
                          <button
                            type="button"
                            onClick={() =>
                              setSpecs((p) => ({ ...p, features: p.features.filter((_, j) => j !== i) }))
                            }
                            className="text-white/30 hover:text-red-400 transition"
                          >
                            <X size={11} />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </Section>
        }

        <Section
          icon={Layers}
          title="Variants"
          desc="Combine any options, then remove combinations you don’t sell."
          open={optionsOpen}
          onToggle={() => setOptionsOpen(!optionsOpen)}
        >
          <Options
            rows={variants}
            change={setVariants}
            axes={axes}
            setAxes={setAxes}
            base={Number(discountPrice || price)}
            images={sortedImages}
          />
          <p className="mt-3 text-sm text-white/70">
            {variants.length} variations · {totalStock || 0} units in stock
          </p>
        </Section>
        <details
          open={errors.fitment ? true : undefined}
          className="p-5 rounded-2xl bg-white/[.03] border border-white/10"
        >
          <summary className="cursor-pointer font-semibold text-sm">Vehicle compatibility</summary>
          <div className="flex flex-wrap gap-3 my-4">
            {["Not applicable", "Universal", "Specific vehicles"].map((mode, i) => (
              <label key={mode} className="text-sm">
                <input
                  type="radio"
                  name="mode"
                  className="accent-orange-500"
                  checked={fitment === "Universal" ? i === 1 : fitment.length ? i === 2 : i === 0}
                  onChange={() => setFitment(i === 1 ? "Universal" : i === 2 ? [blankVehicle()] : [])}
                />{" "}
                {mode}
              </label>
            ))}
          </div>
          {errors.fitment && (
            <p role="alert" className="text-red-400">
              {errors.fitment}
            </p>
          )}
          {Array.isArray(fitment) && fitment.length > 0 && (
            <>
              {fitment.map((v, i) => (
                <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 mb-3" key={i}>
                  {(["type", "make", "model", "from", "to"] as const).map((key, k) => (
                    <label key={key} className="text-xs capitalize text-white/70">
                      {["Vehicle type", "Manufacturer", "Model", "From year", "To year"][k]}
                      <input
                        className={control}
                        value={v[key]}
                        placeholder={["Truck", "Make", "Model", "Optional", "Optional"][k]}
                        onChange={(e) =>
                          setFitment(fitment.map((r, j) => (i === j ? { ...r, [key]: e.target.value } : r)))
                        }
                      />
                    </label>
                  ))}
                  <button onClick={() => setFitment(fitment.filter((_, j) => j !== i))} className="text-sm">
                    Remove
                  </button>
                </div>
              ))}
              <button className={action} onClick={() => setFitment([...fitment, blankVehicle()])}>
                + Add vehicle
              </button>
            </>
          )}
        </details>
        <details className="p-5 rounded-2xl bg-white/[.03] border border-white/10">
          <summary className="cursor-pointer font-semibold text-sm">Search engine listing</summary>
          {(["seoTitle", "seoDescription", "keywords"] as const).map((key, i) => (
            <label key={key} className="block mt-4 text-sm">
              {["Page title", "Meta description", "Keywords"][i]}
              <input
                className={control}
                maxLength={[180, 400, 600][i]}
                value={extra[key]}
                onChange={(e) => setExtra({ ...extra, [key]: e.target.value })}
              />
            </label>
          ))}
        </details>
        <div className="flex flex-wrap items-center gap-3">
          <label className="text-sm mr-auto">
            <input
              className="accent-orange-500"
              type="checkbox"
              checked={isActive}
              onChange={(e) => setActive(e.target.checked)}
            />{" "}
            Visible on storefront after saving
          </label>
          {!isEdit && (
            <button className={action} disabled={saving} onClick={draft.save}>
              Save draft
            </button>
          )}
          <button className={action} onClick={() => setPreview(true)}>
            Preview
          </button>
          {!isEdit && (
            <button className={action} disabled={saving} onClick={() => handleSubmit(true)}>
              Save & add another
            </button>
          )}
        </div>
        {preview && (
          <div className="fixed inset-0 bg-black/80 z-50 grid place-items-center p-5">
            <div
              role="dialog"
              aria-label="Listing preview"
              className="w-full max-w-lg bg-zinc-900 p-6 max-h-[90vh] overflow-auto space-y-3 rounded-2xl"
            >
              <button className={action} onClick={() => setPreview(false)}>
                Back to editor
              </button>
              <div className="flex overflow-auto gap-2">
                {sortedImages.map((i) => (
                  <img key={i.id} src={i.preview} alt="" className="h-44 rounded-lg" />
                ))}
              </div>
              <p className="text-sm text-orange-400">
                {brand} · {apiCategories.find((c) => c.value === category)?.label}
              </p>
              <h2 className="text-2xl font-bold">{name || "Untitled product"}</h2>
              <p>
                ₹{discountPrice || price || "—"} {extra.unit && " / " + extra.unit} · {totalStock || 0} in stock
              </p>
              <p className="whitespace-pre-wrap">{description}</p>
              {details.map((d, i) => (
                <p key={i}>
                  {d.label} · {d.value}
                </p>
              ))}
              {specs.features.map((f) => (
                <p key={f}>{f}</p>
              ))}
              {fitment === "Universal"
                ? "Universal"
                : fitment.map((v, i) => <p key={i}>{Object.values(v).join(" ")}</p>)}
              {variants.map((v) => (
                <p key={v.id}>
                  {v.options.length ? "" : v.size} {v.color} · ₹
                  {Number(discountPrice || price) + Number(v.additionalPrice)} · {v.stock} left
                </p>
              ))}
            </div>
          </div>
        )}
        {/* Bottom save button */}
        <div className="flex items-center justify-between pt-2">
          <button
            type="button"
            onClick={() => navigate("/admin/products")}
            className="px-5 py-2.5 bg-white/[0.03] border border-white/[0.07] hover:bg-white/5 rounded-xl text-sm font-medium text-white/50 hover:text-white/70 transition"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => handleSubmit()}
            disabled={saving}
            className="flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 disabled:opacity-60 text-white rounded-xl text-sm font-semibold shadow-lg shadow-orange-500/20 transition"
          >
            {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
            {isEdit ? "Save Changes" : "Create Product"}
          </button>
        </div>
      </div>
    </div>
  );
}
