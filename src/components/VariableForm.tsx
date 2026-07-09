import { useMemo, useState } from "react";
import type { Prompt } from "../types";
import { hasMissingRequiredValues, renderPreview } from "../utils/template";
import { copyToClipboard } from "../utils/clipboard";

type VariableFormProps = {
  prompt: Prompt;
  onCopied: (renderedText: string) => void;
  onBack: () => void;
};

export function VariableForm({ prompt, onCopied, onBack }: VariableFormProps) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [copyFailed, setCopyFailed] = useState(false);

  const sortedSettings = useMemo(
    () => [...prompt.variableSettings].sort((a, b) => a.sortOrder - b.sortOrder),
    [prompt.variableSettings]
  );

  const preview = useMemo(
    () => renderPreview(prompt.body, prompt.variableSettings, values),
    [prompt.body, prompt.variableSettings, values]
  );

  const missingRequired = hasMissingRequiredValues(prompt.variableSettings, values);

  const handleChange = (key: string, value: string) => {
    setCopyFailed(false);
    setValues((prev) => ({ ...prev, [key]: value }));
  };

  const handleClear = () => {
    setValues({});
    setCopyFailed(false);
  };

  const handleCopy = async () => {
    if (missingRequired) return;
    const success = await copyToClipboard(preview);
    if (success) {
      onCopied(preview);
    } else {
      setCopyFailed(true);
    }
  };

  return (
    <div className="screen variable-form">
      <div className="header">
        <button type="button" className="button button-secondary" onClick={onBack}>戻る</button>
        <h2 className="header-title">{prompt.title}</h2>
      </div>

      <div className="variable-form-fields">
        {sortedSettings.map((setting) => {
          const value = values[setting.key] ?? "";
          const isEmpty = value.trim().length === 0;
          const missing = setting.required && isEmpty;
          const showPrivacyNote = setting.sensitive || setting.inputType === "textarea";
          const fieldId = `var-${setting.key}`;

          return (
            <div className="form-field" key={setting.key}>
              <label htmlFor={fieldId}>
                {setting.label}
                {setting.required && <span className="required-mark"> ・必須</span>}
              </label>
              {setting.helpText && <p className="help-text">{setting.helpText}</p>}

              {setting.inputType === "textarea" ? (
                <textarea
                  id={fieldId}
                  className={`textarea${missing ? " field-missing" : ""}`}
                  value={value}
                  placeholder={setting.placeholder}
                  onChange={(e) => handleChange(setting.key, e.target.value)}
                  rows={4}
                />
              ) : (
                <input
                  id={fieldId}
                  type="text"
                  className={`text-input${missing ? " field-missing" : ""}`}
                  value={value}
                  placeholder={setting.placeholder}
                  onChange={(e) => handleChange(setting.key, e.target.value)}
                />
              )}

              {showPrivacyNote && (
                <p className="privacy-note">
                  この入力値は保存されません。ただし、コピー先のAIサービスへ貼り付ける場合は送信内容に注意してください。
                </p>
              )}
            </div>
          );
        })}

        {sortedSettings.length === 0 && (
          <p className="empty-message">このプロンプトには変数がありません。</p>
        )}
      </div>

      <div className="preview-block">
        <h3>完成版プレビュー</h3>
        <pre className="preview-text">{preview}</pre>
      </div>

      {copyFailed && <p className="error-text">コピーに失敗しました。テキストを長押しして手動でコピーしてください。</p>}

      <div className="bottom-actions">
        <button type="button" className="button button-secondary" onClick={handleClear}>
          入力をクリア
        </button>
        <button
          type="button"
          className="button button-primary"
          onClick={() => void handleCopy()}
          disabled={missingRequired}
        >
          完成版をコピー
        </button>
      </div>
    </div>
  );
}
