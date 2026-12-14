type Option = { stock: number; size?: string; additionalPrice?: number | string };
export function startingVariant<T extends Option>(variants: T[] = [], size = ""): T | null {
  const available = variants.filter((v) => v.stock > 0);
  const matches = available.filter((v) => v.size === size);
  const pool = matches.length ? matches : available.length ? available : variants;
  return pool.reduce<T | null>(
    (best, v) => (!best || Number(v.additionalPrice ?? 0) < Number(best.additionalPrice ?? 0) ? v : best),
    null,
  );
}
