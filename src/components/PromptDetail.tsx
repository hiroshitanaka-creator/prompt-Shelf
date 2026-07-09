import type { Prompt, Shelf } from "../types";
import { formatDateTime } from "../utils/dates";

type PromptDetailProps = {
  prompt: Prompt;
  shelf: Shelf | undefined;
  onBack: () => void;
  onEdit: () => void;
  onDuplicate: () => void;
  onArchiveToggle: () => void;
  onToggleFavorite: () => void;
  onDelete: () => void;
  onCopyRaw: () => void;
  onOpenVariableForm: () => void;
};

export function PromptDetail({
  prompt,
  shelf,
  onBack,
  onEdit,
  onDuplicate,
  onArchiveToggle,
  onToggleFavorite,
  onDelete,
  onCopyRaw,
  onOpenVariableForm,
}: PromptDetailProps) {
  const hasVariables = prompt.variableSettings.length > 0;

  return (
    <div className="screen prompt-detail">
      <div className="header">
        <button type="button" className="button button-secondary" onClick={onBack}>戻る</button>
        <h2 className="header-title">{prompt.title}</h2>
      </div>

      <div className="prompt-detail-meta">
        <span className="prompt-detail-shelf">
          棚: {shelf ? `${shelf.icon ?? ""} ${shelf.name}` : "-"}
        </span>
        <button type="button" className="fav-toggle" onClick={onToggleFavorite}>
          {prompt.favorite ? "★ お気に入り解除" : "☆ お気に入りに追加"}
        </button>
      </div>

      {prompt.archived && <p className="archived-badge">アーカイブ済み</p>}

      {prompt.tags.length > 0 && (
        <div className="tag-row">
          {prompt.tags.map((tag) => <span className="tag" key={tag}>{tag}</span>)}
        </div>
      )}

      <div className="prompt-detail-stats">
        <span>使用回数: {prompt.usageCount}</span>
        <span>そのままコピー: {prompt.rawCopyCount}</span>
        <span>完成版コピー: {prompt.renderedCopyCount}</span>
        <span>最終使用: {prompt.lastUsedAt ? formatDateTime(prompt.lastUsedAt) : "未使用"}</span>
      </div>

      <div className="prompt-detail-body">
        <h3>本文</h3>
        <pre className="preview-text">{prompt.body}</pre>
      </div>

      {prompt.memo && (
        <div className="prompt-detail-memo">
          <h3>メモ</h3>
          <p>{prompt.memo}</p>
        </div>
      )}

      {hasVariables && (
        <div className="prompt-detail-vars">
          <h3>変数</h3>
          <ul>
            {prompt.variableSettings.map((v) => (
              <li key={v.key}>
                <code>{`{{${v.key}}}`}</code> {v.label}（{v.required ? "必須" : "任意"}）
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="bottom-actions prompt-detail-primary-actions">
        {hasVariables && (
          <button type="button" className="button button-primary" onClick={onOpenVariableForm}>
            完成版を作ってコピー
          </button>
        )}
        <button
          type="button"
          className={hasVariables ? "button button-secondary" : "button button-primary"}
          onClick={onCopyRaw}
        >
          そのままコピー
        </button>
      </div>

      <div className="bottom-actions prompt-detail-secondary-actions">
        <button type="button" className="button button-secondary" onClick={onEdit}>編集</button>
        <button type="button" className="button button-secondary" onClick={onDuplicate}>複製</button>
        <button type="button" className="button button-secondary" onClick={onArchiveToggle}>
          {prompt.archived ? "アーカイブ解除" : "アーカイブ"}
        </button>
        <button type="button" className="button button-danger" onClick={onDelete}>削除</button>
      </div>
    </div>
  );
}
