import { useEffect, useMemo, useState } from "react";
import type { Prompt, Shelf, VariableSetting } from "../types";
import { buildVariableSettings } from "../utils/template";

export type PromptEditorSaveData = {
  title: string;
  body: string;
  shelfId: string;
  tags: string[];
  memo: string;
  targetModel: Prompt["targetModel"];
  outputType: Prompt["outputType"];
  favorite: boolean;
  archived: boolean;
  variableSettings: VariableSetting[];
};

type PromptEditorProps = {
  initialPrompt?: Prompt;
  initialShelfId?: string;
  shelves: Shelf[];
  existingTags: string[];
  onSave: (data: PromptEditorSaveData) => void;
  onCancel: () => void;
};

const TARGET_MODELS: Array<NonNullable<Prompt["targetModel"]>> = [
  "",
  "ChatGPT",
  "Claude",
  "Gemini",
  "Codex",
  "Other",
];

const OUTPUT_TYPES: Array<NonNullable<Prompt["outputType"]>> = [
  "",
  "Markdown",
  "Table",
  "JSON",
  "Code",
  "PlainText",
  "Other",
];

export function PromptEditor({
  initialPrompt,
  initialShelfId,
  shelves,
  existingTags,
  onSave,
  onCancel,
}: PromptEditorProps) {
  const [title, setTitle] = useState(initialPrompt?.title ?? "");
  const [body, setBody] = useState(initialPrompt?.body ?? "");
  const [shelfId, setShelfId] = useState(
    initialPrompt?.shelfId ?? initialShelfId ?? shelves[0]?.id ?? ""
  );
  const [tagsText, setTagsText] = useState((initialPrompt?.tags ?? []).join(", "));
  const [memo, setMemo] = useState(initialPrompt?.memo ?? "");
  const [targetModel, setTargetModel] = useState<Prompt["targetModel"]>(
    initialPrompt?.targetModel ?? ""
  );
  const [outputType, setOutputType] = useState<Prompt["outputType"]>(
    initialPrompt?.outputType ?? ""
  );
  const [favorite, setFavorite] = useState(initialPrompt?.favorite ?? false);
  const [archived, setArchived] = useState(initialPrompt?.archived ?? false);
  const [variableSettings, setVariableSettings] = useState<VariableSetting[]>(
    initialPrompt?.variableSettings ?? []
  );
  const [error, setError] = useState<string | null>(null);

  // Re-derive variable settings whenever body changes, preserving existing
  // per-key configuration and dropping settings for variables no longer present.
  useEffect(() => {
    setVariableSettings((prev) => buildVariableSettings(body, prev));
  }, [body]);

  const tags = useMemo(
    () =>
      tagsText
        .split(",")
        .map((t) => t.trim())
        .filter((t) => t.length > 0),
    [tagsText]
  );

  const tagSuggestions = useMemo(
    () => existingTags.filter((t) => !tags.includes(t)).slice(0, 12),
    [existingTags, tags]
  );

  const updateVariable = (key: string, patch: Partial<VariableSetting>) => {
    setVariableSettings((prev) => prev.map((v) => (v.key === key ? { ...v, ...patch } : v)));
  };

  const handleAddSuggestedTag = (tag: string) => {
    setTagsText((prev) => (prev.trim().length > 0 ? `${prev}, ${tag}` : tag));
  };

  const handleSubmit = () => {
    if (title.trim().length === 0) {
      setError("タイトルを入力してください。");
      return;
    }
    if (body.trim().length === 0) {
      setError("本文を入力してください。");
      return;
    }
    if (shelfId.trim().length === 0) {
      setError("棚を選択してください。");
      return;
    }
    setError(null);
    onSave({
      title: title.trim(),
      body,
      shelfId,
      tags,
      memo,
      targetModel,
      outputType,
      favorite,
      archived,
      variableSettings,
    });
  };

  return (
    <div className="screen prompt-editor">
      <div className="header">
        <button type="button" className="button button-secondary" onClick={onCancel}>キャンセル</button>
        <h2 className="header-title">{initialPrompt ? "プロンプト編集" : "プロンプト追加"}</h2>
      </div>

      {error && <p className="error-text">{error}</p>}

      <div className="form-field">
        <label htmlFor="prompt-title">タイトル *</label>
        <input
          id="prompt-title"
          type="text"
          className="text-input"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </div>

      <div className="form-field">
        <label htmlFor="prompt-shelf">棚 *</label>
        <select
          id="prompt-shelf"
          className="select-input"
          value={shelfId}
          onChange={(e) => setShelfId(e.target.value)}
        >
          {shelves.map((s) => (
            <option key={s.id} value={s.id}>
              {s.icon ? `${s.icon} ` : ""}{s.name}
            </option>
          ))}
        </select>
      </div>

      <div className="form-field">
        <label htmlFor="prompt-tags">タグ（カンマ区切り）</label>
        <input
          id="prompt-tags"
          type="text"
          className="text-input"
          value={tagsText}
          onChange={(e) => setTagsText(e.target.value)}
        />
        {tagSuggestions.length > 0 && (
          <div className="tag-suggestions">
            {tagSuggestions.map((tag) => (
              <button
                type="button"
                key={tag}
                className="tag tag-suggestion"
                onClick={() => handleAddSuggestedTag(tag)}
              >
                + {tag}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="form-field">
        <label htmlFor="prompt-body">本文 *</label>
        <textarea
          id="prompt-body"
          className="textarea textarea-body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={10}
        />
        <p className="help-text">{"{{変数名}} と書くと、使用時に入力欄になります。"}</p>
      </div>

      <div className="form-field">
        <label htmlFor="prompt-memo">メモ</label>
        <textarea
          id="prompt-memo"
          className="textarea"
          value={memo}
          onChange={(e) => setMemo(e.target.value)}
          rows={3}
        />
      </div>

      <div className="form-row">
        <div className="form-field">
          <label htmlFor="prompt-target-model">対象モデル</label>
          <select
            id="prompt-target-model"
            className="select-input"
            value={targetModel}
            onChange={(e) => setTargetModel(e.target.value as Prompt["targetModel"])}
          >
            {TARGET_MODELS.map((m) => (
              <option key={m} value={m}>{m === "" ? "未指定" : m}</option>
            ))}
          </select>
        </div>

        <div className="form-field">
          <label htmlFor="prompt-output-type">出力形式</label>
          <select
            id="prompt-output-type"
            className="select-input"
            value={outputType}
            onChange={(e) => setOutputType(e.target.value as Prompt["outputType"])}
          >
            {OUTPUT_TYPES.map((o) => (
              <option key={o} value={o}>{o === "" ? "未指定" : o}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="form-row toggles">
        <label className="checkbox-label">
          <input type="checkbox" checked={favorite} onChange={(e) => setFavorite(e.target.checked)} />
          お気に入り
        </label>
        <label className="checkbox-label">
          <input type="checkbox" checked={archived} onChange={(e) => setArchived(e.target.checked)} />
          アーカイブ
        </label>
      </div>

      {variableSettings.length > 0 && (
        <div className="variable-settings-block">
          <h3>変数設定（本文から自動検出）</h3>
          {variableSettings.map((v) => (
            <div className="variable-setting-row" key={v.key}>
              <div className="variable-setting-key"><code>{`{{${v.key}}}`}</code></div>

              <div className="form-field">
                <label htmlFor={`vs-label-${v.key}`}>表示名</label>
                <input
                  id={`vs-label-${v.key}`}
                  type="text"
                  className="text-input"
                  value={v.label}
                  onChange={(e) => updateVariable(v.key, { label: e.target.value })}
                />
              </div>

              <div className="form-row">
                <div className="form-field">
                  <label htmlFor={`vs-type-${v.key}`}>入力形式</label>
                  <select
                    id={`vs-type-${v.key}`}
                    className="select-input"
                    value={v.inputType}
                    onChange={(e) =>
                      updateVariable(v.key, { inputType: e.target.value as VariableSetting["inputType"] })
                    }
                  >
                    <option value="text">1行</option>
                    <option value="textarea">複数行</option>
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor={`vs-placeholder-${v.key}`}>プレースホルダー</label>
                  <input
                    id={`vs-placeholder-${v.key}`}
                    type="text"
                    className="text-input"
                    value={v.placeholder ?? ""}
                    onChange={(e) => updateVariable(v.key, { placeholder: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-field">
                <label htmlFor={`vs-help-${v.key}`}>ヘルプテキスト</label>
                <input
                  id={`vs-help-${v.key}`}
                  type="text"
                  className="text-input"
                  value={v.helpText ?? ""}
                  onChange={(e) => updateVariable(v.key, { helpText: e.target.value })}
                />
              </div>

              <div className="form-row toggles">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={v.required}
                    onChange={(e) => updateVariable(v.key, { required: e.target.checked })}
                  />
                  必須
                </label>
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={Boolean(v.sensitive)}
                    onChange={(e) => updateVariable(v.key, { sensitive: e.target.checked })}
                  />
                  機密情報の可能性
                </label>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="bottom-actions">
        <button type="button" className="button button-primary" onClick={handleSubmit}>保存</button>
      </div>
    </div>
  );
}
