import { db } from "./db";
import type { Prompt, Settings, Shelf } from "../types";
import { generateId } from "../utils/ids";
import { nowIso } from "../utils/dates";
import { buildVariableSettings } from "../utils/template";

export const INITIAL_SHELF_IDS = {
  work: "shelf-work",
  coding: "shelf-coding",
  research: "shelf-research",
  writing: "shelf-writing",
  idea: "shelf-idea",
  study: "shelf-study",
  image: "shelf-image",
  aiOps: "shelf-ai-ops",
  unsorted: "shelf-unsorted",
} as const;

const UNSORTED_SHELF_NAME = "未分類";

type ShelfSeed = Omit<Shelf, "createdAt" | "updatedAt" | "schemaVersion">;

function initialShelfSeeds(): ShelfSeed[] {
  return [
    { id: INITIAL_SHELF_IDS.work, name: "仕事", icon: "💼", description: "メール、報告、議事録、提案", sortOrder: 0 },
    { id: INITIAL_SHELF_IDS.coding, name: "コーディング", icon: "💻", description: "実装、レビュー、デバッグ、設計", sortOrder: 1 },
    { id: INITIAL_SHELF_IDS.research, name: "調査", icon: "🔎", description: "比較、要約、ファクトチェック", sortOrder: 2 },
    { id: INITIAL_SHELF_IDS.writing, name: "文章作成", icon: "✍️", description: "ブログ、SNS、説明文、提案文", sortOrder: 3 },
    { id: INITIAL_SHELF_IDS.idea, name: "アイデア", icon: "💡", description: "企画、改善案、アプリ案", sortOrder: 4 },
    { id: INITIAL_SHELF_IDS.study, name: "学習", icon: "📚", description: "勉強、理解、問題作成", sortOrder: 5 },
    { id: INITIAL_SHELF_IDS.image, name: "画像生成", icon: "🖼️", description: "画像生成プロンプト", sortOrder: 6 },
    { id: INITIAL_SHELF_IDS.aiOps, name: "AI運用", icon: "🤖", description: "ChatGPT、Claude、Gemini、Codex用", sortOrder: 7 },
    { id: INITIAL_SHELF_IDS.unsorted, name: UNSORTED_SHELF_NAME, icon: "🗂️", description: "仮置き", sortOrder: 8 },
  ];
}

function createInitialShelves(): Shelf[] {
  const ts = nowIso();
  return initialShelfSeeds().map((s) => ({ ...s, createdAt: ts, updatedAt: ts, schemaVersion: 1 }));
}

function makeSamplePrompt(partial: {
  title: string;
  body: string;
  shelfId: string;
  tags: string[];
}): Prompt {
  const ts = nowIso();
  return {
    id: generateId(),
    title: partial.title,
    body: partial.body,
    shelfId: partial.shelfId,
    tags: partial.tags,
    memo: "",
    targetModel: "",
    outputType: "",
    favorite: false,
    archived: false,
    usageCount: 0,
    rawCopyCount: 0,
    renderedCopyCount: 0,
    variableSettings: buildVariableSettings(partial.body, []),
    createdAt: ts,
    updatedAt: ts,
    schemaVersion: 1,
  };
}

function createSamplePrompts(): Prompt[] {
  const sample1 = makeSamplePrompt({
    title: "調査整理プロンプト",
    shelfId: INITIAL_SHELF_IDS.research,
    tags: ["調査", "整理", "比較"],
    body: [
      "あなたは{{role}}です。",
      "",
      "以下のテーマについて調査・整理してください。",
      "",
      "テーマ：",
      "{{topic}}",
      "",
      "知りたいこと：",
      "{{questions}}",
      "",
      "出力形式：",
      "{{format}}",
      "",
      "注意：",
      "事実、推測、不明点を分けてください。",
    ].join("\n"),
  });

  const sample2 = makeSamplePrompt({
    title: "コードレビュー",
    shelfId: INITIAL_SHELF_IDS.coding,
    tags: ["コードレビュー", "GitHub", "Codex"],
    body: [
      "あなたは熟練のコードレビュアーです。",
      "",
      "以下のコードをレビューしてください。",
      "",
      "レビュー観点：",
      "{{review_points}}",
      "",
      "コード：",
      "{{code}}",
      "",
      "出力形式：",
      "1. 致命的な問題",
      "2. 改善点",
      "3. 修正版コード",
      "4. テスト観点",
    ].join("\n"),
  });

  const sample3 = makeSamplePrompt({
    title: "文章改善",
    shelfId: INITIAL_SHELF_IDS.writing,
    tags: ["文章改善", "編集", "表現"],
    body: [
      "あなたは{{role}}です。",
      "",
      "以下の文章を、{{tone}}な文体で改善してください。",
      "",
      "目的：",
      "{{purpose}}",
      "",
      "対象読者：",
      "{{audience}}",
      "",
      "文章：",
      "{{source_text}}",
      "",
      "出力形式：",
      "{{format}}",
    ].join("\n"),
  });

  return [sample1, sample2, sample3];
}

function createInitialSettings(defaultShelfId: string): Settings {
  return {
    id: "main",
    theme: "system",
    defaultShelfId,
    showSensitiveWarning: true,
    schemaVersion: 1,
  };
}

/** Ensures the non-deletable "未分類" shelf exists (defensive; e.g. after a restore). */
export async function ensureUnsortedShelfExists(): Promise<void> {
  const byId = await db.shelves.get(INITIAL_SHELF_IDS.unsorted);
  if (byId) return;
  const byName = await db.shelves.where("name").equals(UNSORTED_SHELF_NAME).first();
  if (byName) return;
  const ts = nowIso();
  const count = await db.shelves.count();
  await db.shelves.add({
    id: INITIAL_SHELF_IDS.unsorted,
    name: UNSORTED_SHELF_NAME,
    icon: "🗂️",
    description: "仮置き",
    sortOrder: count,
    createdAt: ts,
    updatedAt: ts,
    schemaVersion: 1,
  });
}

/** Recreates the full initial dataset unconditionally (used after "delete all"). */
export async function reseedAll(): Promise<void> {
  await db.shelves.bulkAdd(createInitialShelves());
  await db.prompts.bulkAdd(createSamplePrompts());
  await db.settings.add(createInitialSettings(INITIAL_SHELF_IDS.unsorted));
}

let initPromise: Promise<{ freshInstall: boolean }> | null = null;

/**
 * Idempotent app initialization: seeds initial shelves / sample prompts /
 * settings only if the database is empty. Safe to call multiple times;
 * concurrent calls within the same session share one in-flight promise.
 */
export function initializeDatabase(): Promise<{ freshInstall: boolean }> {
  if (!initPromise) {
    initPromise = (async () => {
      const shelfCount = await db.shelves.count();
      const freshInstall = shelfCount === 0;

      if (freshInstall) {
        await db.shelves.bulkAdd(createInitialShelves());
      } else {
        await ensureUnsortedShelfExists();
      }

      const promptCount = await db.prompts.count();
      if (promptCount === 0) {
        await db.prompts.bulkAdd(createSamplePrompts());
      }

      const settings = await db.settings.get("main");
      if (!settings) {
        await db.settings.add(createInitialSettings(INITIAL_SHELF_IDS.unsorted));
      }

      return { freshInstall };
    })();
  }
  return initPromise;
}
