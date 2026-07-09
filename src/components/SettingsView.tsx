import { useRef, useState } from "react";
import type { Settings } from "../types";
import { daysSince, formatDateTime } from "../utils/dates";

const APP_VERSION = "1.0.0";

type SettingsViewProps = {
  settings: Settings;
  counts: { shelves: number; prompts: number; archived: number };
  onExport: () => void;
  onImportFile: (file: File, mode: "merge" | "replace") => void;
  onThemeChange: (theme: Settings["theme"]) => void;
  onSensitiveWarningChange: (value: boolean) => void;
  onDeleteAll: () => void;
  onBack: () => void;
};

export function SettingsView({
  settings,
  counts,
  onExport,
  onImportFile,
  onThemeChange,
  onSensitiveWarningChange,
  onDeleteAll,
  onBack,
}: SettingsViewProps) {
  const [importMode, setImportMode] = useState<"merge" | "replace">("merge");
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [showReplaceConfirm, setShowReplaceConfirm] = useState(false);
  const [replaceConfirmText, setReplaceConfirmText] = useState("");
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const staleBackup = (daysSince(settings.lastBackupAt) ?? Infinity) >= 7;

  const handleFileSelected = (file: File) => {
    if (importMode === "replace") {
      setPendingFile(file);
      setShowReplaceConfirm(true);
    } else {
      onImportFile(file, "merge");
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleConfirmReplace = () => {
    if (replaceConfirmText !== "REPLACE" || !pendingFile) return;
    onImportFile(pendingFile, "replace");
    setShowReplaceConfirm(false);
    setReplaceConfirmText("");
    setPendingFile(null);
  };

  const handleConfirmDeleteAll = () => {
    if (deleteConfirmText !== "DELETE") return;
    onDeleteAll();
    setShowDeleteConfirm(false);
    setDeleteConfirmText("");
  };

  return (
    <div className="screen settings-view">
      <div className="header">
        <button type="button" className="button button-secondary" onClick={onBack}>戻る</button>
        <h2 className="header-title">設定</h2>
      </div>

      <section className="settings-section">
        <h3>バックアップ</h3>
        <p>最終バックアップ: {settings.lastBackupAt ? formatDateTime(settings.lastBackupAt) : "未実施"}</p>
        {staleBackup && (
          <p className="warning-text">7日以上バックアップしていません。エクスポートをおすすめします。</p>
        )}
        <p className="privacy-note">
          バックアップファイルには保存済みプロンプト本文が含まれます。取り扱いに注意してください。
        </p>
        <button type="button" className="button button-primary" onClick={onExport}>JSONエクスポート</button>
      </section>

      <section className="settings-section">
        <h3>復元（JSONインポート）</h3>
        <div className="import-mode-select">
          <label className="radio-label">
            <input
              type="radio"
              name="import-mode"
              checked={importMode === "merge"}
              onChange={() => setImportMode("merge")}
            />
            追加のみ
          </label>
          <label className="radio-label">
            <input
              type="radio"
              name="import-mode"
              checked={importMode === "replace"}
              onChange={() => setImportMode("replace")}
            />
            全置換（危険）
          </label>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json"
          className="file-input"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFileSelected(file);
          }}
        />

        {showReplaceConfirm && (
          <div className="confirm-box">
            <p className="warning-text">
              全置換を行うと、現在のデータはすべて削除され、インポートしたデータに置き換わります。元に戻せません。
            </p>
            <p>続行するには下の欄に「REPLACE」と入力してください。</p>
            <input
              type="text"
              className="text-input"
              value={replaceConfirmText}
              onChange={(e) => setReplaceConfirmText(e.target.value)}
            />
            <div className="bottom-actions">
              <button type="button" className="button button-secondary" onClick={() => setShowReplaceConfirm(false)}>
                キャンセル
              </button>
              <button
                type="button"
                className="button button-danger"
                disabled={replaceConfirmText !== "REPLACE"}
                onClick={handleConfirmReplace}
              >
                全置換を実行
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="settings-section">
        <h3>テーマ</h3>
        <div className="theme-select">
          {(["system", "light", "dark"] as const).map((t) => (
            <label className="radio-label" key={t}>
              <input
                type="radio"
                name="theme"
                checked={settings.theme === t}
                onChange={() => onThemeChange(t)}
              />
              {t === "system" ? "端末設定に従う" : t === "light" ? "ライト" : "ダーク"}
            </label>
          ))}
        </div>
      </section>

      <section className="settings-section">
        <h3>安全</h3>
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={settings.showSensitiveWarning}
            onChange={(e) => onSensitiveWarningChange(e.target.checked)}
          />
          機密情報の注意表示を有効にする
        </label>
      </section>

      <section className="settings-section">
        <h3>データ件数</h3>
        <p>棚数: {counts.shelves}</p>
        <p>プロンプト数: {counts.prompts}</p>
        <p>アーカイブ数: {counts.archived}</p>
      </section>

      <section className="settings-section">
        <h3>アプリ情報</h3>
        <p>Prompt Shelf v{APP_VERSION}</p>
      </section>

      <section className="settings-section danger-zone">
        <h3>危険な操作</h3>
        {!showDeleteConfirm ? (
          <button type="button" className="button button-danger" onClick={() => setShowDeleteConfirm(true)}>
            全データ削除
          </button>
        ) : (
          <div className="confirm-box">
            <p className="warning-text">すべての棚とプロンプトが削除されます。元に戻せません。</p>
            <p>続行するには下の欄に「DELETE」と入力してください。</p>
            <input
              type="text"
              className="text-input"
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
            />
            <div className="bottom-actions">
              <button type="button" className="button button-secondary" onClick={() => setShowDeleteConfirm(false)}>
                キャンセル
              </button>
              <button
                type="button"
                className="button button-danger"
                disabled={deleteConfirmText !== "DELETE"}
                onClick={handleConfirmDeleteAll}
              >
                完全に削除する
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
