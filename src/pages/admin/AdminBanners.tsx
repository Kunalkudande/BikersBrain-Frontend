import BannerArtwork from "@/components/BannerArtwork";
import { useCallback, useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Images, Loader2, Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { adminApi, type HomepageBanner } from "@/lib/api";
import HeaderOffersEditor from "./HeaderOffersEditor";

type FormState = {
  altText: string;
  headline: string;
  description: string;
  buttonText: string;
  targetUrl: string;
  isActive: boolean;
  startsAt: string;
  endsAt: string;
  desktopImage: File | null;
  mobileImage: File | null;
  removeMobileImage: boolean;
};

const emptyForm: FormState = {
  altText: "",
  headline: "",
  description: "",
  buttonText: "",
  targetUrl: "/products?sale=true",
  isActive: false,
  startsAt: "",
  endsAt: "",
  desktopImage: null,
  mobileImage: null,
  removeMobileImage: false,
};

const inputClass = "border-white/15 bg-white/5 text-white placeholder:text-white/30";

function localDateTime(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function bannerStatus(banner: HomepageBanner) {
  if (!banner.isActive) return "Hidden";
  const now = Date.now();
  if (banner.startsAt && new Date(banner.startsAt).getTime() > now) return "Scheduled";
  if (banner.endsAt && new Date(banner.endsAt).getTime() <= now) return "Ended";
  return "Live";
}

export default function AdminBanners() {
  const { toast } = useToast();
  const [banners, setBanners] = useState<HomepageBanner[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [desktopPreview, setDesktopPreview] = useState("");
  const [mobilePreview, setMobilePreview] = useState("");

  const load = useCallback(async () => {
    try {
      const response = await adminApi.getBanners();
      setBanners(response.data);
    } catch (error) {
      toast({
        title: "Could not load banners",
        description: error instanceof Error ? error.message : undefined,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);
  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!form.desktopImage) {
      setDesktopPreview("");
      return;
    }
    const url = URL.createObjectURL(form.desktopImage);
    setDesktopPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [form.desktopImage]);
  useEffect(() => {
    if (!form.mobileImage) {
      setMobilePreview("");
      return;
    }
    const url = URL.createObjectURL(form.mobileImage);
    setMobilePreview(url);
    return () => URL.revokeObjectURL(url);
  }, [form.mobileImage]);

  const openNew = () => {
    setEditingId(null);
    setForm({ ...emptyForm });
    setShowForm(true);
  };
  const openEdit = (banner: HomepageBanner) => {
    setEditingId(banner.id);
    setForm({
      altText: banner.altText,
      headline: banner.headline || "",
      description: banner.description || "",
      buttonText: banner.buttonText || "",
      targetUrl: banner.targetUrl,
      isActive: Boolean(banner.isActive),
      startsAt: localDateTime(banner.startsAt),
      endsAt: localDateTime(banner.endsAt),
      desktopImage: null,
      mobileImage: null,
      removeMobileImage: false,
    });
    setShowForm(true);
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editingId && !form.desktopImage) {
      toast({ title: "Choose a desktop image", variant: "destructive" });
      return;
    }
    if (!form.targetUrl.startsWith("/") || form.targetUrl.startsWith("//")) {
      toast({ title: "Enter a store link starting with /", variant: "destructive" });
      return;
    }
    if (form.startsAt && form.endsAt && new Date(form.endsAt) <= new Date(form.startsAt)) {
      toast({ title: "End date must be after start date", variant: "destructive" });
      return;
    }
    const data = new FormData();
    for (const key of ["altText", "headline", "description", "buttonText", "targetUrl"] as const)
      data.append(key, form[key]);
    data.append("isActive", String(form.isActive));
    data.append("startsAt", form.startsAt ? new Date(form.startsAt).toISOString() : "");
    data.append("endsAt", form.endsAt ? new Date(form.endsAt).toISOString() : "");
    if (form.desktopImage) data.append("desktopImage", form.desktopImage);
    if (form.mobileImage) data.append("mobileImage", form.mobileImage);
    if (form.removeMobileImage) data.append("removeMobileImage", "true");
    setBusy(true);
    try {
      if (editingId) await adminApi.updateBanner(editingId, data);
      else await adminApi.createBanner(data);
      toast({ title: editingId ? "Banner updated" : "Banner created" });
      setShowForm(false);
      setForm({ ...emptyForm });
      await load();
    } catch (error) {
      toast({
        title: "Could not save banner",
        description: error instanceof Error ? error.message : undefined,
        variant: "destructive",
      });
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (banner: HomepageBanner) => {
    setBusy(true);
    try {
      const data = new FormData();
      data.append("isActive", String(!banner.isActive));
      await adminApi.updateBanner(banner.id, data);
      await load();
    } catch (error) {
      toast({
        title: "Could not change banner status",
        description: error instanceof Error ? error.message : undefined,
        variant: "destructive",
      });
    } finally {
      setBusy(false);
    }
  };

  const remove = async (banner: HomepageBanner) => {
    if (!window.confirm(`Delete "${banner.altText}"?`)) return;
    setBusy(true);
    try {
      await adminApi.deleteBanner(banner.id);
      toast({ title: "Banner deleted" });
      await load();
    } catch (error) {
      toast({
        title: "Could not delete banner",
        description: error instanceof Error ? error.message : undefined,
        variant: "destructive",
      });
    } finally {
      setBusy(false);
    }
  };

  const move = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= banners.length) return;
    const reordered = [...banners];
    [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
    setBusy(true);
    try {
      await adminApi.reorderBanners(reordered.map((banner) => banner.id));
      setBanners(reordered);
    } catch (error) {
      toast({
        title: "Could not reorder banners",
        description: error instanceof Error ? error.message : undefined,
        variant: "destructive",
      });
    } finally {
      setBusy(false);
    }
  };

  const editing = banners.find((banner) => banner.id === editingId);
  const [previewWidth, setPreviewWidth] = useState(390);
  const artwork = {
    ...form,
    desktopImageUrl: desktopPreview || editing?.desktopImageUrl || "",
    mobileImageUrl: form.removeMobileImage ? "" : mobilePreview || editing?.mobileImageUrl || "",
  };
  return (
    <div className="space-y-6 p-5 lg:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Images className="text-primary" size={24} />
            <h1 className="font-oswald text-3xl font-bold uppercase">Homepage banners</h1>
          </div>
          <p className="mt-1 text-sm text-white/50">Manage the sliding offers at the top of your store.</p>
        </div>
        {!showForm && (
          <Button onClick={openNew} className="gap-2">
            <Plus size={17} /> Add banner
          </Button>
        )}
      </div>

      <HeaderOffersEditor />

      {showForm && (
        <form onSubmit={save} className="space-y-6 rounded-xl border border-white/10 bg-white/[0.03] p-5 lg:p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-oswald text-xl font-bold uppercase">{editingId ? "Edit banner" : "New banner"}</h2>
            <Button type="button" variant="ghost" onClick={() => setShowForm(false)}>
              <X size={18} /> Close
            </Button>
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="desktop-image">Desktop image {editingId ? "" : "*"}</Label>
              <Input
                id="desktop-image"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className={inputClass}
                onChange={(event) =>
                  setForm((current) => ({ ...current, desktopImage: event.target.files?.[0] ?? null }))
                }
              />
              <p className="text-xs text-white/40">Recommended: 1920 × 650 px, JPG, PNG or WebP, up to 5 MB.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="mobile-image">Mobile image</Label>
              <Input
                id="mobile-image"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className={inputClass}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    mobileImage: event.target.files?.[0] ?? null,
                    removeMobileImage: false,
                  }))
                }
              />
              <p className="text-xs text-white/40">
                Recommended: 750 × 800 px. Desktop image is used if this is empty.
              </p>
              {editing?.mobileImageUrl && !form.mobileImage && (
                <label className="flex items-center gap-2 text-xs text-white/60">
                  <input
                    type="checkbox"
                    checked={form.removeMobileImage}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, removeMobileImage: event.target.checked }))
                    }
                  />{" "}
                  Remove mobile image
                </label>
              )}
            </div>
          </div>
          {artwork.desktopImageUrl && (
            <div className="space-y-3">
              <div className="flex gap-2 items-center flex-wrap">
                <strong className="mr-auto">Live preview</strong>
                {[0, 360, 390, 430].map((w) => (
                  <Button
                    key={w}
                    type="button"
                    size="sm"
                    aria-pressed={previewWidth === w}
                    variant={previewWidth === w ? "default" : "outline"}
                    onClick={() => setPreviewWidth(w)}
                  >
                    {w ? w + " px" : "Desktop"}
                  </Button>
                ))}
              </div>
              {!artwork.mobileImageUrl && (
                <p className="text-sm text-amber-300">
                  Phones will show the full desktop image. Add a mobile image for larger lettering, or use the
                  image description as a readable caption when there’s no other text.
                </p>
              )}
              <div className="overflow-x-auto rounded-lg bg-black/40">
                <div className="mx-auto" style={{ width: previewWidth || "100%", minWidth: previewWidth || 760 }}>
                  <BannerArtwork banner={artwork} preview={previewWidth ? "phone" : "desktop"} />
                </div>
              </div>
            </div>
          )}
          <div className="grid gap-5 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="banner-alt">Image description *</Label>
              <Input
                id="banner-alt"
                value={form.altText}
                required
                minLength={3}
                maxLength={160}
                className={inputClass}
                placeholder="Helmet sale banner"
                onChange={(event) => setForm((current) => ({ ...current, altText: event.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="banner-link">Click destination *</Label>
              <Input
                id="banner-link"
                value={form.targetUrl}
                required
                className={inputClass}
                placeholder="/products?sale=true"
                onChange={(event) => setForm((current) => ({ ...current, targetUrl: event.target.value }))}
              />
              <p className="text-xs text-white/40">Use a store path such as /products?category=FULL_FACE.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="banner-headline">Headline (optional)</Label>
              <Input
                id="banner-headline"
                value={form.headline}
                maxLength={100}
                className={inputClass}
                placeholder="The riding season starts here"
                onChange={(event) => setForm((current) => ({ ...current, headline: event.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="banner-button">Button text (optional)</Label>
              <Input
                id="banner-button"
                value={form.buttonText}
                maxLength={40}
                className={inputClass}
                placeholder="Shop offers"
                onChange={(event) => setForm((current) => ({ ...current, buttonText: event.target.value }))}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="banner-description">Supporting text (optional)</Label>
            <Input
              id="banner-description"
              value={form.description}
              maxLength={240}
              className={inputClass}
              onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
            />
            <p className="text-xs text-white/40">
              Leave headline, text and button blank if the words are already part of your image.
            </p>
          </div>
          <div className="grid gap-5 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="banner-start">Start date and time (optional)</Label>
              <Input
                id="banner-start"
                type="datetime-local"
                value={form.startsAt}
                className={inputClass}
                onChange={(event) => setForm((current) => ({ ...current, startsAt: event.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="banner-end">End date and time (optional)</Label>
              <Input
                id="banner-end"
                type="datetime-local"
                value={form.endsAt}
                className={inputClass}
                onChange={(event) => setForm((current) => ({ ...current, endsAt: event.target.value }))}
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5">
            <div className="flex items-center gap-3">
              <Switch
                checked={form.isActive}
                onCheckedChange={(checked) => setForm((current) => ({ ...current, isActive: checked }))}
              />
              <span className="text-sm">{form.isActive ? "Published" : "Hidden"}</span>
            </div>
            <Button type="submit" disabled={busy} className="gap-2">
              {busy ? <Loader2 size={17} className="animate-spin" /> : <Save size={17} />} Save banner
            </Button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="animate-spin text-primary" />
        </div>
      ) : banners.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/15 p-12 text-center text-white/50">
          No banners yet. Add your first offer image to start the slider.
        </div>
      ) : (
        <div className="space-y-3">
          {banners.map((banner, index) => (
            <div
              key={banner.id}
              className="flex flex-col gap-4 rounded-xl border border-white/10 bg-white/[0.03] p-3 sm:flex-row sm:items-center"
            >
              <img
                src={banner.desktopImageUrl}
                alt={banner.altText}
                className="h-auto w-full rounded-md object-contain sm:w-48"
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="truncate font-semibold">{banner.headline || banner.altText}</h3>
                  <span
                    className={`rounded px-2 py-0.5 text-xs ${bannerStatus(banner) === "Live" ? "bg-green-500/15 text-green-300" : "bg-white/10 text-white/50"}`}
                  >
                    {bannerStatus(banner)}
                  </span>
                </div>
                <p className="mt-1 truncate text-xs text-white/45">{banner.targetUrl}</p>
                {(banner.startsAt || banner.endsAt) && (
                  <p className="mt-1 text-xs text-white/45">
                    {banner.startsAt ? `From ${new Date(banner.startsAt).toLocaleString()}` : "Any start"} ·{" "}
                    {banner.endsAt ? `Until ${new Date(banner.endsAt).toLocaleString()}` : "No end"}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1">
                <Button
                  size="icon"
                  variant="ghost"
                  disabled={busy || index === 0}
                  aria-label="Move banner up"
                  onClick={() => move(index, -1)}
                >
                  <ArrowUp size={16} />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  disabled={busy || index === banners.length - 1}
                  aria-label="Move banner down"
                  onClick={() => move(index, 1)}
                >
                  <ArrowDown size={16} />
                </Button>
                <Button size="sm" variant="outline" disabled={busy} onClick={() => toggle(banner)}>
                  {banner.isActive ? "Hide" : "Publish"}
                </Button>
                <Button size="icon" variant="ghost" aria-label="Edit banner" onClick={() => openEdit(banner)}>
                  <Pencil size={16} />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  disabled={busy}
                  aria-label="Delete banner"
                  className="text-red-400 hover:text-red-300"
                  onClick={() => remove(banner)}
                >
                  <Trash2 size={16} />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
