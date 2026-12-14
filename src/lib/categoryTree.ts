type Category = {
  id?: string;
  value: string;
  label: string;
  parentId?: string | null;
  sortOrder?: number;
  groupSortOrder?: number;
};
export function flattenCategories<T extends Category>(categories: T[]) {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const seen = new Set<string>();
  const result: { cat: T; depth: number; path: string }[] = [];
  function walk(list: T[], depth = 0, prefix = "") {
    for (const cat of list.sort(
      (a, b) =>
        (a.groupSortOrder ?? 0) - (b.groupSortOrder ?? 0) ||
        (a.sortOrder ?? 0) - (b.sortOrder ?? 0) ||
        a.label.localeCompare(b.label),
    )) {
      if (seen.has(cat.value)) continue;
      seen.add(cat.value);
      const path = prefix + cat.label;
      result.push({ cat, depth, path });
      if (cat.id)
        walk(
          categories.filter((child) => child.parentId === cat.id),
          depth + 1,
          path + " › ",
        );
    }
  }
  walk(categories.filter((c) => !c.parentId || !byId.has(c.parentId)));
  return result;
}
