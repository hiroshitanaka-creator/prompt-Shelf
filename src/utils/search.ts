import type { Prompt, Shelf } from "../types";

export type SearchFilters = {
  shelfId?: string;
  tag?: string;
  favoriteOnly?: boolean;
  targetModel?: string;
  outputType?: string;
  includeArchived?: boolean;
};

/**
 * Local, case-insensitive substring search across title / body / tags /
 * memo / shelf name / targetModel / outputType, with optional filters.
 * Archived prompts are excluded unless filters.includeArchived is set.
 */
export function searchPrompts(
  prompts: Prompt[],
  shelvesById: Map<string, Shelf>,
  query: string,
  filters: SearchFilters = {}
): Prompt[] {
  const q = query.trim().toLowerCase();

  return prompts.filter((p) => {
    if (!filters.includeArchived && p.archived) return false;
    if (filters.shelfId && p.shelfId !== filters.shelfId) return false;
    if (filters.tag && !p.tags.includes(filters.tag)) return false;
    if (filters.favoriteOnly && !p.favorite) return false;
    if (filters.targetModel && p.targetModel !== filters.targetModel) return false;
    if (filters.outputType && p.outputType !== filters.outputType) return false;

    if (q.length === 0) return true;

    const shelfName = shelvesById.get(p.shelfId)?.name ?? "";
    const haystack = [
      p.title,
      p.body,
      p.tags.join(" "),
      p.memo ?? "",
      shelfName,
      p.targetModel ?? "",
      p.outputType ?? "",
    ]
      .join(" \n ")
      .toLowerCase();

    return haystack.includes(q);
  });
}

/** Prompts that have been used at least once, most recently used first. */
export function sortByRecentlyUsed(prompts: Prompt[]): Prompt[] {
  return prompts
    .filter((p): p is Prompt & { lastUsedAt: string } => Boolean(p.lastUsedAt))
    .sort((a, b) => b.lastUsedAt.localeCompare(a.lastUsedAt));
}
