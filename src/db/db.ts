import Dexie, { type Table } from "dexie";
import type { Prompt, Settings, Shelf } from "../types";

export class PromptShelfDB extends Dexie {
  prompts!: Table<Prompt, string>;
  shelves!: Table<Shelf, string>;
  settings!: Table<Settings, string>;

  constructor() {
    super("PromptShelfDB");
    this.version(1).stores({
      prompts: "id, title, shelfId, favorite, archived, updatedAt, lastUsedAt",
      shelves: "id, name, sortOrder",
      settings: "id",
    });
  }
}

export const db = new PromptShelfDB();
