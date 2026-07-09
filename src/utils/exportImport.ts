import type { ExportData, Prompt, Shelf } from "../types";
import { db } from "../db/db";
import { INITIAL_SHELF_IDS } from "../db/seed";
import { generateId } from "./ids";
import { formatBackupFilenameTimestamp, nowIso } from "./dates";

export async function buildExportData(): Promise<ExportData> {
  const [shelves, prompts, settings] = await Promise.all([
    db.shelves.toArray(),
    db.prompts.toArray(),
    db.settings.get("main"),
  ]);

  return {
    app: "Prompt Shelf",
    schemaVersion: 1,
    exportedAt: nowIso(),
    shelves,
    prompts,
    settings: settings ?? {
      id: "main",
      theme: "system",
      defaultShelfId: INITIAL_SHELF_IDS.unsorted,
      showSensitiveWarning: true,
      schemaVersion: 1,
    },
  };
}

export function downloadExportData(data: ExportData): void {
  const json = JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const filename = `prompt-shelf-backup-${formatBackupFilenameTimestamp(new Date())}.json`;

  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function validateExportData(data: unknown): data is ExportData {
  if (!data || typeof data !== "object") return false;
  const d = data as Record<string, unknown>;
  if (d.app !== "Prompt Shelf") return false;
  if (d.schemaVersion !== 1) return false;
  if (!Array.isArray(d.shelves)) return false;
  if (!Array.isArray(d.prompts)) return false;
  if (!d.settings || typeof d.settings !== "object") return false;
  return true;
}

/**
 * Add-only import: existing data is kept. Non-colliding IDs are added as-is;
 * colliding shelf/prompt IDs get freshly generated ones, with prompt shelfId
 * references remapped accordingly. Prompts referencing an unresolvable shelf
 * fall back to the 未分類 shelf.
 */
export async function importMergeData(data: ExportData): Promise<void> {
  const existingShelves = await db.shelves.toArray();
  const existingShelfIds = new Set(existingShelves.map((s) => s.id));
  const existingPrompts = await db.prompts.toArray();
  const existingPromptIds = new Set(existingPrompts.map((p) => p.id));

  const shelfIdMap = new Map<string, string>();
  const newShelves: Shelf[] = [];

  for (const shelf of data.shelves) {
    if (existingShelfIds.has(shelf.id)) {
      const newId = generateId();
      shelfIdMap.set(shelf.id, newId);
      newShelves.push({ ...shelf, id: newId });
    } else {
      shelfIdMap.set(shelf.id, shelf.id);
      newShelves.push({ ...shelf });
    }
  }

  const allValidShelfIds = new Set<string>([...existingShelfIds, ...newShelves.map((s) => s.id)]);

  const newPrompts: Prompt[] = [];
  for (const prompt of data.prompts) {
    const id = existingPromptIds.has(prompt.id) ? generateId() : prompt.id;
    const mappedShelfId = shelfIdMap.get(prompt.shelfId) ?? prompt.shelfId;
    const shelfId = allValidShelfIds.has(mappedShelfId) ? mappedShelfId : INITIAL_SHELF_IDS.unsorted;
    newPrompts.push({ ...prompt, id, shelfId });
  }

  await db.transaction("rw", db.shelves, db.prompts, async () => {
    if (newShelves.length > 0) await db.shelves.bulkAdd(newShelves);
    if (newPrompts.length > 0) await db.prompts.bulkAdd(newPrompts);
  });
}

/** Full replace: current data is wiped and replaced by the imported data. */
export async function importReplaceData(data: ExportData): Promise<void> {
  await db.transaction("rw", db.shelves, db.prompts, db.settings, async () => {
    await db.shelves.clear();
    await db.prompts.clear();
    await db.settings.clear();
    await db.shelves.bulkAdd(data.shelves);
    await db.prompts.bulkAdd(data.prompts);
    await db.settings.put(data.settings);
  });
}
