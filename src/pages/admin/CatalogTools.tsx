import { useEffect, useRef, useState } from "react";
import { ScanBarcode, X } from "lucide-react";
import { adminApi } from "@/lib/api";

export const control =
  "min-w-0 w-full rounded-lg bg-zinc-900 border border-white/15 p-2.5 text-sm text-white focus:border-orange-500";
export const action =
  "inline-flex items-center justify-center gap-2 text-sm text-orange-400 border border-orange-500/30 rounded-lg px-3 py-2 hover:bg-orange-500/10 disabled:opacity-40";
export type Vehicle = { type: string; make: string; model: string; from: string; to: string };
export type Fitment = "Universal" | Vehicle[];
export const blankVehicle = () => ({ type: "", make: "", model: "", from: "", to: "" });
export type Option = { name: string; value: string };
export type VariantRow = {
  id: string;
  variantId?: string;
  size: string;
  color: string;
  stock: string;
  additionalPrice: string;
  sku?: string;
  options: Option[];
  imageId?: string;
};
export type Axis = { name: string; values: string };

export function combinations(axes: Axis[]) {
  let rows: Option[][] = [[]];
  const names = new Set<string>();
  for (const axis of axes) {
    const name = axis.name.trim();
    const values = [
      ...new Set(
        axis.values
          .split(",")
          .map((v) => v.trim())
          .filter(Boolean),
      ),
    ];
    if (!name || !values.length || names.has(name.toLowerCase()))
      throw Error("Give each option a unique name and at least one value.");
    names.add(name.toLowerCase());
    if (rows.length * values.length > 200) throw Error("Choose fewer values to stay within 200 variations.");
    rows = rows.flatMap((row) => values.map((value) => [...row, { name, value }]));
  }
  return rows;
}

export function Barcode({ onRead }: { onRead: (code: string) => void }) {
  const [open, setOpen] = useState(false),
    [error, setError] = useState("");
  const video = useRef<HTMLVideoElement>(null);
  const callback = useRef(onRead);
  callback.current = onRead;
  useEffect(() => {
    if (!open) return;
    let closed = false,
      stop: (() => void) | undefined;
    import("@zxing/browser")
      .then(async ({ BrowserMultiFormatReader }) => {
        if (closed) return;
        const reader = new BrowserMultiFormatReader();
        const stream = await reader.decodeFromConstraints(
          { video: { facingMode: { ideal: "environment" } } },
          video.current!,
          (result) => {
            if (!closed && result) {
              closed = true;
              setOpen(false);
              callback.current(result.getText());
            }
          },
        );
        stop = () => stream.stop();
        if (closed) stop();
      })
      .catch(() => {
        if (!closed) {
          setOpen(false);
          setError("Camera unavailable. Type the barcode instead.");
        }
      });
    return () => {
      closed = true;
      stop?.();
    };
  }, [open]);
  return (
    <>
      <button
        type="button"
        className={action}
        aria-label="Scan barcode"
        title="Scan barcode"
        onClick={() => {
          setError("");
          setOpen(true);
        }}
      >
        <ScanBarcode size={18} />
        <span className="hidden lg:inline">Scan</span>
      </button>
      {error && <small role="alert">{error}</small>}
      {open && (
        <div className="fixed inset-0 z-[100] bg-black/90 grid place-items-center">
          <div className="max-w-md p-5">
            <video muted playsInline ref={video} className="w-full" />
            <button className={action} onClick={() => setOpen(false)}>
              Close scanner
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function Options({
  rows,
  change,
  images,
  axes,
  setAxes,
  base,
}: {
  rows: VariantRow[];
  change: (v: VariantRow[]) => void;
  images: { id: string }[];
  axes: Axis[];
  setAxes: (a: Axis[]) => void;
  base: number;
}) {
  const [error, setError] = useState("");
  function generate() {
    try {
      const next = [...rows];
      for (const options of combinations(axes)) {
        const color = options.map((o) => o.name + ": " + o.value).join(" · ");
        if (!next.some((v) => v.color.toLowerCase() === color.toLowerCase()))
          next.push({
            id: crypto.randomUUID(),
            options,
            size: "FREE_SIZE",
            color,
            stock: "0",
            additionalPrice: "0",
          });
      }
      if (next.length > 200) throw Error("Limit of 200 variations per product.");
      change(next);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <div className="space-y-3 mt-4">
      {axes.map((a, i) => (
        <div className="flex gap-2" key={i}>
          {(["name", "values"] as const).map((key) => (
            <input
              key={key}
              aria-label={"Option " + key + " " + (i + 1)}
              placeholder={key === "name" ? "e.g. Voltage" : "12V, 24V"}
              value={a[key]}
              className={control}
              onChange={(e) => setAxes(axes.map((v, j) => (i === j ? { ...v, [key]: e.target.value } : v)))}
            />
          ))}
          <button aria-label="Remove option" onClick={() => setAxes(axes.filter((_, j) => j !== i))}>
            <X size={16} />
          </button>
        </div>
      ))}
      <div className="flex gap-2 flex-wrap">
        <button
          className={action}
          disabled={axes.length >= 12}
          onClick={() => setAxes([...axes, { name: "", values: "" }])}
        >
          + Option type
        </button>
        <button className={action} disabled={!axes.length} onClick={generate}>
          Generate combinations
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {rows.map((v, i) => {
        const patch = (data: Partial<VariantRow>) => change(rows.map((r, j) => (i === j ? { ...r, ...data } : r)));
        return (
          <div
            key={v.id}
            className="p-3 rounded-xl bg-white/5 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs text-white/70"
          >
            <div className="col-span-full flex justify-between text-sm text-white">
              <strong>{v.options.length ? v.color : v.size + " / " + v.color}</strong>
              <button aria-label={"Remove " + v.color} onClick={() => change(rows.filter((_, j) => i !== j))}>
                <X size={16} />
              </button>
            </div>
            {!v.options.length && (
              <>
                <select className={control} value={v.size} onChange={(e) => patch({ size: e.target.value })}>
                  {["XS", "S", "M", "L", "XL", "XXL", "FREE_SIZE"].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
                <input
                  aria-label="Colour"
                  className={control}
                  value={v.color}
                  onChange={(e) => patch({ color: e.target.value })}
                />
              </>
            )}
            <label>
              Stock
              <input
                className={control}
                type="number"
                min="0"
                value={v.stock}
                onChange={(e) => patch({ stock: e.target.value })}
              />
            </label>
            <label>
              Extra ₹ · total ₹{(base + Number(v.additionalPrice)).toFixed(2)}
              <input
                className={control}
                type="number"
                min="0"
                value={v.additionalPrice}
                onChange={(e) => patch({ additionalPrice: e.target.value })}
              />
            </label>
            <label>
              SKU
              <input
                className={control}
                value={v.sku || ""}
                placeholder="Automatic"
                onChange={(e) => patch({ sku: e.target.value })}
              />
            </label>
            <label>
              Photo
              <select
                className={control}
                value={v.imageId || ""}
                onChange={(e) => patch({ imageId: e.target.value })}
              >
                <option value="">Primary</option>
                {images.map((img, n) => (
                  <option key={img.id} value={img.id}>
                    Photo {n + 1}
                  </option>
                ))}
              </select>
            </label>
          </div>
        );
      })}
    </div>
  );
}

export function QuickEdit({
  product,
  onClose,
  onSaved,
}: {
  product: any;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [price, setPrice] = useState(String(product.price)),
    [sale, setSale] = useState(String(product.discountPrice ?? ""));
  const variants = product.variants || [];
  const [stocks, setStocks] = useState<string[]>(
    (variants.length ? variants : [product]).map((v: any) => String(v.stock)),
  );
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex justify-end">
      <form
        className="w-full max-w-md bg-zinc-950 p-6 overflow-auto space-y-4 text-white"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            if (sale && Number(sale) >= Number(price)) throw Error("Selling price must be below MRP.");
            await adminApi.updateProduct(product.id, {
              price: Number(price),
              discountPrice: sale ? Number(sale) : null,
              stock: stocks.reduce((n, s) => n + Number(s), 0),
              ...(variants.length
                ? {
                    variants: variants.map((v: any, i: number) => ({
                      id: v.id,
                      size: v.size,
                      color: v.color,
                      stock: Number(stocks[i]),
                    })),
                  }
                : {}),
            });
            onSaved();
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <h2 className="font-semibold text-xl">Quick edit</h2>
        <p>{product.name}</p>
        <label className="block">
          MRP ₹
          <input
            className={control}
            required
            type="number"
            min=".01"
            step=".01"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />
        </label>
        <label className="block">
          Selling price ₹
          <input
            className={control}
            type="number"
            min=".01"
            step=".01"
            value={sale}
            onChange={(e) => setSale(e.target.value)}
          />
        </label>
        {stocks.map((s, i) => (
          <label key={i} className="block">
            {variants[i]
              ? [variants[i].size === "FREE_SIZE" ? "" : variants[i].size, variants[i].color].join(" ")
              : "Stock"}
            <input
              required
              type="number"
              min="0"
              className={control}
              value={s}
              onChange={(e) => setStocks(stocks.map((x, j) => (i === j ? e.target.value : x)))}
            />
          </label>
        ))}
        {error && <p role="alert">{error}</p>}
        <button disabled={busy} className={action}>
          Save changes
        </button>{" "}
        <button type="button" onClick={onClose}>
          Cancel
        </button>
      </form>
    </div>
  );
}

export async function jpeg(file: File) {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, 1024 / Math.max(bitmap.width, bitmap.height));
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.82).split(",")[1];
}
