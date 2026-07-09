import { useCallback, useEffect, useMemo, useState } from "react";
import type { Prompt, Settings, Shelf } from "../types";
import { db } from "../db/db";
import { INITIAL_SHELF_IDS, ensureUnsortedShelfExists, initializeDatabase, reseedAll } from "../db/seed";
import { generateId } from "../utils/ids";
import { nowIso } from "../utils/dates";
import { copyToClipboard } from "../utils/clipboard";
import {
  buildExportData,
  downloadExportData,
  importMergeData,
  importReplaceData,
  validateExportData,
} from "../utils/exportImport";
import { searchPrompts, sortByRecentlyUsed } from "../utils/search";

import { SearchBox } from "../components/SearchBox";
import { ShelfCard } from "../components/ShelfCard";
import { PromptList } from "../components/PromptList";
import { PromptDetail } from "../components/PromptDetail";
import { PromptEditor, type PromptEditorSaveData } from "../components/PromptEditor";
import { VariableForm } from "../components/VariableForm";
import { ShelfEditor, type ShelfEditorSaveData } from "../components/ShelfEditor";
import { SettingsView } from "../components/SettingsView";
import { Toast } from "../components/Toast";

type Screen =
  | { name: "home" }
  | { name: "shelf"; shelfId: string }
  | { name: "smart"; view: "favorites" | "recent" }
  | { name: "promptDetail"; promptId: string }
  | { name: "promptEditor"; promptId: string | null; initialShelfId: string | null }
  | { name: "variableForm"; promptId: string }
  | { name: "shelfEditor"; shelfId: string | null }
  | { name: "settings" };

const DEFAULT_SETTINGS: Settings = {
  id: "main",
  theme: "system",
  defaultShelfId: INITIAL_SHELF_IDS.unsorted,
  showSensitiveWarning: true,
  schemaVersion: 1,
};

export default function App() {
  const [ready, setReady] = useState(false);
  const [shelves, setShelves] = useState<Shelf[]>([]);
  const [prompts, setPrompts] = useState<Prompt[]>([]);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [screen, setScreen] = useState<Screen>({ name: "home" });
  const [homeQuery, setHomeQuery] = useState("");
  const [shelfQuery, setShelfQuery] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [showFirstRunNotice, setShowFirstRunNotice] = useState(false);

  const showToast = useCallback((message: string) => setToast(message), []);

  const refreshData = useCallback(async () => {
    const [s, p, cfg] = await Promise.all([
      db.shelves.orderBy("sortOrder").toArray(),
      db.prompts.toArray(),
      db.settings.get("main"),
    ]);
    setShelves(s);
    setPrompts(p);
    if (cfg) setSettings(cfg);
  }, []);

  useEffect(() => {
    (async () => {
      const { freshInstall } = await initializeDatabase();
      await refreshData();
      setReady(true);
      if (freshInstall) setShowFirstRunNotice(true);
    })();
  }, [refreshData]);

  // Apply theme (resolving "system" via prefers-color-scheme) to the document.
  useEffect(() => {
    const root = document.documentElement;
    const apply = (mode: "light" | "dark") => root.setAttribute("data-theme", mode);

    if (settings.theme === "system") {
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      apply(mq.matches ? "dark" : "light");
      const listener = (e: MediaQueryListEvent) => apply(e.matches ? "dark" : "light");
      mq.addEventListener("change", listener);
      return () => mq.removeEventListener("change", listener);
    }
    apply(settings.theme);
    return undefined;
  }, [settings.theme]);

  const shelvesById = useMemo(() => new Map(shelves.map((s) => [s.id, s])), [shelves]);

  const promptsByShelf = useMemo(() => {
    const map = new Map<string, Prompt[]>();
    for (const p of prompts) {
      if (p.archived) continue;
      const list = map.get(p.shelfId) ?? [];
      list.push(p);
      map.set(p.shelfId, list);
    }
    return map;
  }, [prompts]);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    prompts.forEach((p) => p.tags.forEach((t) => set.add(t)));
    return Array.from(set).sort();
  }, [prompts]);

  const archivedCount = useMemo(() => prompts.filter((p) => p.archived).length, [prompts]);

  const favoritePrompts = useMemo(() => prompts.filter((p) => p.favorite && !p.archived), [prompts]);
  const recentPrompts = useMemo(
    () => sortByRecentlyUsed(prompts.filter((p) => !p.archived)),
    [prompts]
  );

  const homeSearchResults = useMemo(() => {
    if (homeQuery.trim().length === 0) return [];
    return searchPrompts(prompts, shelvesById, homeQuery);
  }, [prompts, shelvesById, homeQuery]);

  const currentShelfId = screen.name === "shelf" ? screen.shelfId : null;
  const shelfDetailResults = useMemo(() => {
    if (!currentShelfId) return [];
    const list = promptsByShelf.get(currentShelfId) ?? [];
    if (shelfQuery.trim().length === 0) return list;
    return searchPrompts(list, shelvesById, shelfQuery, { shelfId: currentShelfId });
  }, [currentShelfId, promptsByShelf, shelfQuery, shelvesById]);

  // --- Shelf handlers ---------------------------------------------------

  const handleSaveShelf = useCallback(
    async (data: ShelfEditorSaveData) => {
      const editingId = screen.name === "shelfEditor" ? screen.shelfId : null;
      const ts = nowIso();
      if (editingId) {
        await db.shelves.update(editingId, {
          name: data.name,
          icon: data.icon,
          description: data.description,
          updatedAt: ts,
        });
      } else {
        const maxSort = shelves.reduce((m, s) => Math.max(m, s.sortOrder), -1);
        await db.shelves.add({
          id: generateId(),
          name: data.name,
          icon: data.icon,
          description: data.description,
          sortOrder: maxSort + 1,
          createdAt: ts,
          updatedAt: ts,
          schemaVersion: 1,
        });
      }
      await refreshData();
      setScreen({ name: "home" });
      showToast("保存しました");
    },
    [screen, shelves, refreshData, showToast]
  );

  const handleDeleteShelf = useCallback(
    async (shelfId: string) => {
      if (shelfId === INITIAL_SHELF_IDS.unsorted) {
        showToast("未分類棚は削除できません");
        return;
      }
      await db.transaction("rw", db.shelves, db.prompts, async () => {
        await db.prompts
          .where("shelfId")
          .equals(shelfId)
          .modify({ shelfId: INITIAL_SHELF_IDS.unsorted, updatedAt: nowIso() });
        await db.shelves.delete(shelfId);
      });
      await refreshData();
      setScreen({ name: "home" });
      showToast("削除しました");
    },
    [refreshData, showToast]
  );

  // --- Prompt handlers ----------------------------------------------------

  const handleSavePrompt = useCallback(
    async (data: PromptEditorSaveData) => {
      const editingId = screen.name === "promptEditor" ? screen.promptId : null;
      const ts = nowIso();

      if (editingId) {
        const existing = await db.prompts.get(editingId);
        if (!existing) return;
        await db.prompts.put({ ...existing, ...data, updatedAt: ts });
        await refreshData();
        setScreen({ name: "promptDetail", promptId: editingId });
      } else {
        const id = generateId();
        const newPrompt: Prompt = {
          id,
          title: data.title,
          body: data.body,
          shelfId: data.shelfId,
          tags: data.tags,
          memo: data.memo,
          targetModel: data.targetModel,
          outputType: data.outputType,
          favorite: data.favorite,
          archived: data.archived,
          usageCount: 0,
          rawCopyCount: 0,
          renderedCopyCount: 0,
          variableSettings: data.variableSettings,
          createdAt: ts,
          updatedAt: ts,
          schemaVersion: 1,
        };
        await db.prompts.add(newPrompt);
        await refreshData();
        setScreen({ name: "promptDetail", promptId: id });
      }
      showToast("保存しました");
    },
    [screen, refreshData, showToast]
  );

  const handleDeletePrompt = useCallback(
    async (id: string) => {
      await db.prompts.delete(id);
      await refreshData();
      setScreen({ name: "home" });
      showToast("削除しました");
    },
    [refreshData, showToast]
  );

  const handleDuplicatePrompt = useCallback(
    async (id: string) => {
      const original = await db.prompts.get(id);
      if (!original) return;
      const ts = nowIso();
      const copy: Prompt = {
        ...original,
        id: generateId(),
        title: `${original.title}（コピー）`,
        favorite: false,
        usageCount: 0,
        rawCopyCount: 0,
        renderedCopyCount: 0,
        createdAt: ts,
        updatedAt: ts,
        lastUsedAt: undefined,
      };
      await db.prompts.add(copy);
      await refreshData();
      setScreen({ name: "promptDetail", promptId: copy.id });
      showToast("複製しました");
    },
    [refreshData, showToast]
  );

  const handleToggleFavorite = useCallback(
    async (id: string) => {
      const p = await db.prompts.get(id);
      if (!p) return;
      await db.prompts.update(id, { favorite: !p.favorite, updatedAt: nowIso() });
      await refreshData();
    },
    [refreshData]
  );

  const handleToggleArchive = useCallback(
    async (id: string) => {
      const p = await db.prompts.get(id);
      if (!p) return;
      await db.prompts.update(id, { archived: !p.archived, updatedAt: nowIso() });
      await refreshData();
      showToast(p.archived ? "アーカイブを解除しました" : "アーカイブしました");
    },
    [refreshData, showToast]
  );

  const handleCopyRaw = useCallback(
    async (prompt: Prompt) => {
      const success = await copyToClipboard(prompt.body);
      if (!success) {
        showToast("コピーに失敗しました");
        return;
      }
      await db.prompts.update(prompt.id, {
        usageCount: prompt.usageCount + 1,
        rawCopyCount: prompt.rawCopyCount + 1,
        lastUsedAt: nowIso(),
      });
      await refreshData();
      showToast("コピーしました");
    },
    [refreshData, showToast]
  );

  const handlePrimaryCardAction = useCallback(
    (prompt: Prompt) => {
      if (prompt.variableSettings.length > 0) {
        setScreen({ name: "variableForm", promptId: prompt.id });
      } else {
        void handleCopyRaw(prompt);
      }
    },
    [handleCopyRaw]
  );

  const handleVariableCopied = useCallback(
    async (prompt: Prompt) => {
      await db.prompts.update(prompt.id, {
        usageCount: prompt.usageCount + 1,
        renderedCopyCount: prompt.renderedCopyCount + 1,
        lastUsedAt: nowIso(),
      });
      await refreshData();
      showToast("完成版をコピーしました");
      setScreen({ name: "promptDetail", promptId: prompt.id });
    },
    [refreshData, showToast]
  );

  // --- Backup / settings handlers -----------------------------------------

  const handleExport = useCallback(async () => {
    const data = await buildExportData();
    downloadExportData(data);
    await db.settings.update("main", { lastBackupAt: nowIso() });
    await refreshData();
    showToast("エクスポートしました");
  }, [refreshData, showToast]);

  const handleImportFile = useCallback(
    async (file: File, mode: "merge" | "replace") => {
      try {
        const text = await file.text();
        const parsed: unknown = JSON.parse(text);
        if (!validateExportData(parsed)) {
          showToast("不正なファイルです");
          return;
        }
        if (mode === "merge") {
          await importMergeData(parsed);
        } else {
          await importReplaceData(parsed);
        }
        await ensureUnsortedShelfExists();
        await refreshData();
        showToast("インポートしました");
      } catch {
        showToast("エラーが発生しました");
      }
    },
    [refreshData, showToast]
  );

  const handleDeleteAll = useCallback(async () => {
    await db.transaction("rw", db.shelves, db.prompts, db.settings, async () => {
      await db.shelves.clear();
      await db.prompts.clear();
      await db.settings.clear();
    });
    await reseedAll();
    await refreshData();
    setScreen({ name: "home" });
    showToast("削除しました");
  }, [refreshData, showToast]);

  const handleThemeChange = useCallback(
    async (theme: Settings["theme"]) => {
      await db.settings.update("main", { theme });
      await refreshData();
    },
    [refreshData]
  );

  const handleSensitiveWarningChange = useCallback(
    async (value: boolean) => {
      await db.settings.update("main", { showSensitiveWarning: value });
      await refreshData();
    },
    [refreshData]
  );

  if (!ready) {
    return (
      <div className="app">
        <div className="loading-screen">読み込み中…</div>
      </div>
    );
  }

  return (
    <div className="app">
      {showFirstRunNotice && (
        <div className="modal-overlay">
          <div className="modal-box">
            <h3>ご利用にあたって</h3>
            <p>
              APIキー、パスワード、個人情報、社内機密などは保存しないでください。
              バックアップJSONには保存済みプロンプト本文が含まれます。
            </p>
            <button
              type="button"
              className="button button-primary"
              onClick={() => setShowFirstRunNotice(false)}
            >
              了解しました
            </button>
          </div>
        </div>
      )}

      {screen.name === "home" && (
        <div className="screen home-screen">
          <div className="header">
            <h1 className="app-title">Prompt Shelf</h1>
            <button
              type="button"
              className="icon-button"
              onClick={() => setScreen({ name: "settings" })}
              aria-label="設定"
            >
              ⚙️
            </button>
          </div>

          <SearchBox value={homeQuery} onChange={setHomeQuery} placeholder="タイトル・本文・タグを検索" />

          {homeQuery.trim().length > 0 ? (
            <PromptList
              prompts={homeSearchResults}
              emptyMessage="該当するプロンプトが見つかりません"
              onOpen={(id) => setScreen({ name: "promptDetail", promptId: id })}
              onPrimaryAction={handlePrimaryCardAction}
            />
          ) : (
            <>
              <div className="smart-views">
                <button
                  type="button"
                  className="card smart-view-card"
                  onClick={() => setScreen({ name: "smart", view: "favorites" })}
                >
                  ★ お気に入り<span className="smart-view-count">{favoritePrompts.length}</span>
                </button>
                <button
                  type="button"
                  className="card smart-view-card"
                  onClick={() => setScreen({ name: "smart", view: "recent" })}
                >
                  🕒 最近使った
                </button>
              </div>

              <div className="shelf-list">
                {shelves.map((shelf) => (
                  <ShelfCard
                    key={shelf.id}
                    shelf={shelf}
                    promptCount={(promptsByShelf.get(shelf.id) ?? []).length}
                    onClick={() => setScreen({ name: "shelf", shelfId: shelf.id })}
                  />
                ))}
              </div>

              <div className="bottom-actions">
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={() => setScreen({ name: "shelfEditor", shelfId: null })}
                >
                  ＋棚を追加
                </button>
              </div>
            </>
          )}

          <button
            type="button"
            className="fab"
            onClick={() => setScreen({ name: "promptEditor", promptId: null, initialShelfId: null })}
            aria-label="プロンプト追加"
          >
            ＋
          </button>
        </div>
      )}

      {screen.name === "shelf" &&
        (() => {
          const shelf = shelvesById.get(screen.shelfId);
          const isUnsorted = screen.shelfId === INITIAL_SHELF_IDS.unsorted;
          return (
            <div className="screen shelf-detail">
              <div className="header">
                <button type="button" className="button button-secondary" onClick={() => setScreen({ name: "home" })}>
                  戻る
                </button>
                <h2 className="header-title">{shelf?.icon} {shelf?.name ?? "棚"}</h2>
                <button
                  type="button"
                  className="icon-button"
                  aria-label="棚を編集"
                  onClick={() => setScreen({ name: "shelfEditor", shelfId: screen.shelfId })}
                >
                  ✏️
                </button>
              </div>

              {shelf?.description && <p className="shelf-description">{shelf.description}</p>}

              <SearchBox value={shelfQuery} onChange={setShelfQuery} placeholder="この棚の中を検索" />

              <PromptList
                prompts={shelfDetailResults}
                emptyMessage="この棚にはまだプロンプトがありません"
                onOpen={(id) => setScreen({ name: "promptDetail", promptId: id })}
                onPrimaryAction={handlePrimaryCardAction}
              />

              <div className="bottom-actions">
                <button
                  type="button"
                  className="button button-primary"
                  onClick={() =>
                    setScreen({ name: "promptEditor", promptId: null, initialShelfId: screen.shelfId })
                  }
                >
                  ＋この棚に追加
                </button>
                {!isUnsorted && shelf && (
                  <button
                    type="button"
                    className="button button-danger"
                    onClick={() => {
                      if (window.confirm(`「${shelf.name}」を削除しますか？中のプロンプトは未分類へ移動します。`)) {
                        void handleDeleteShelf(shelf.id);
                      }
                    }}
                  >
                    この棚を削除
                  </button>
                )}
              </div>
            </div>
          );
        })()}

      {screen.name === "smart" && (
        <div className="screen smart-view-screen">
          <div className="header">
            <button type="button" className="button button-secondary" onClick={() => setScreen({ name: "home" })}>
              戻る
            </button>
            <h2 className="header-title">{screen.view === "favorites" ? "★ お気に入り" : "🕒 最近使った"}</h2>
          </div>
          <PromptList
            prompts={screen.view === "favorites" ? favoritePrompts : recentPrompts}
            emptyMessage={screen.view === "favorites" ? "お気に入りはまだありません" : "利用履歴はまだありません"}
            onOpen={(id) => setScreen({ name: "promptDetail", promptId: id })}
            onPrimaryAction={handlePrimaryCardAction}
          />
        </div>
      )}

      {screen.name === "promptDetail" &&
        (() => {
          const prompt = prompts.find((p) => p.id === screen.promptId);
          if (!prompt) {
            return (
              <div className="screen">
                <p className="empty-message">プロンプトが見つかりません</p>
                <button type="button" className="button button-secondary" onClick={() => setScreen({ name: "home" })}>
                  ホームへ戻る
                </button>
              </div>
            );
          }
          return (
            <PromptDetail
              prompt={prompt}
              shelf={shelvesById.get(prompt.shelfId)}
              onBack={() => setScreen({ name: "home" })}
              onEdit={() => setScreen({ name: "promptEditor", promptId: prompt.id, initialShelfId: null })}
              onDuplicate={() => void handleDuplicatePrompt(prompt.id)}
              onArchiveToggle={() => void handleToggleArchive(prompt.id)}
              onToggleFavorite={() => void handleToggleFavorite(prompt.id)}
              onDelete={() => {
                if (window.confirm("このプロンプトを削除しますか？この操作は元に戻せません。")) {
                  void handleDeletePrompt(prompt.id);
                }
              }}
              onCopyRaw={() => void handleCopyRaw(prompt)}
              onOpenVariableForm={() => setScreen({ name: "variableForm", promptId: prompt.id })}
            />
          );
        })()}

      {screen.name === "promptEditor" && (
        <PromptEditor
          initialPrompt={screen.promptId ? prompts.find((p) => p.id === screen.promptId) : undefined}
          initialShelfId={screen.initialShelfId ?? undefined}
          shelves={shelves}
          existingTags={allTags}
          onSave={(data) => void handleSavePrompt(data)}
          onCancel={() =>
            screen.promptId
              ? setScreen({ name: "promptDetail", promptId: screen.promptId })
              : setScreen({ name: "home" })
          }
        />
      )}

      {screen.name === "variableForm" &&
        (() => {
          const prompt = prompts.find((p) => p.id === screen.promptId);
          if (!prompt) return null;
          return (
            <VariableForm
              prompt={prompt}
              onBack={() => setScreen({ name: "promptDetail", promptId: prompt.id })}
              onCopied={() => void handleVariableCopied(prompt)}
            />
          );
        })()}

      {screen.name === "shelfEditor" &&
        (() => {
          const editingShelf = screen.shelfId ? shelvesById.get(screen.shelfId) : undefined;
          return (
            <ShelfEditor
              initialName={editingShelf?.name}
              initialIcon={editingShelf?.icon}
              initialDescription={editingShelf?.description}
              onSave={(data) => void handleSaveShelf(data)}
              onCancel={() => setScreen({ name: "home" })}
            />
          );
        })()}

      {screen.name === "settings" && (
        <SettingsView
          settings={settings}
          counts={{ shelves: shelves.length, prompts: prompts.length, archived: archivedCount }}
          onExport={() => void handleExport()}
          onImportFile={(file, mode) => void handleImportFile(file, mode)}
          onThemeChange={(theme) => void handleThemeChange(theme)}
          onSensitiveWarningChange={(v) => void handleSensitiveWarningChange(v)}
          onDeleteAll={() => void handleDeleteAll()}
          onBack={() => setScreen({ name: "home" })}
        />
      )}

      <Toast message={toast} onDone={() => setToast(null)} />
    </div>
  );
}
