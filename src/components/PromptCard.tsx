import type { Prompt } from "../types";
import { formatDateTime } from "../utils/dates";

type PromptCardProps = {
  prompt: Prompt;
  onOpen: () => void;
  onPrimaryAction: () => void;
};

export function PromptCard({ prompt, onOpen, onPrimaryAction }: PromptCardProps) {
  const hasVariables = prompt.variableSettings.length > 0;

  return (
    <div className="card prompt-card">
      <button type="button" className="prompt-card-main" onClick={onOpen}>
        <div className="prompt-card-title-row">
          {prompt.favorite && (
            <span className="prompt-card-fav" aria-label="お気に入り">★</span>
          )}
          <span className="prompt-card-title">{prompt.title}</span>
        </div>

        {prompt.tags.length > 0 && (
          <div className="tag-row">
            {prompt.tags.map((tag) => (
              <span className="tag" key={tag}>{tag}</span>
            ))}
          </div>
        )}

        {hasVariables && (
          <div className="prompt-card-vars">
            {prompt.variableSettings.map((v) => `{{${v.key}}}`).join("  ")}
          </div>
        )}

        <div className="prompt-card-meta">
          <span>使用 {prompt.usageCount} 回</span>
          <span>{prompt.lastUsedAt ? formatDateTime(prompt.lastUsedAt) : "未使用"}</span>
        </div>
      </button>

      <button type="button" className="button button-secondary prompt-card-action" onClick={onPrimaryAction}>
        {hasVariables ? "完成版を作る" : "コピー"}
      </button>
    </div>
  );
}
