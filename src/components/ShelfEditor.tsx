import { useState } from "react";

export type ShelfEditorSaveData = {
  name: string;
  icon: string;
  description: string;
};

type ShelfEditorProps = {
  initialName?: string;
  initialIcon?: string;
  initialDescription?: string;
  onSave: (data: ShelfEditorSaveData) => void;
  onCancel: () => void;
};

export function ShelfEditor({
  initialName,
  initialIcon,
  initialDescription,
  onSave,
  onCancel,
}: ShelfEditorProps) {
  const [name, setName] = useState(initialName ?? "");
  const [icon, setIcon] = useState(initialIcon ?? "");
  const [description, setDescription] = useState(initialDescription ?? "");
  const [error, setError] = useState<string | null>(null);

  const isEditing = initialName !== undefined;

  const handleSubmit = () => {
    if (name.trim().length === 0) {
      setError("棚名を入力してください。");
      return;
    }
    setError(null);
    onSave({ name: name.trim(), icon, description });
  };

  return (
    <div className="screen shelf-editor">
      <div className="header">
        <button type="button" className="button button-secondary" onClick={onCancel}>キャンセル</button>
        <h2 className="header-title">{isEditing ? "棚編集" : "棚追加"}</h2>
      </div>

      {error && <p className="error-text">{error}</p>}

      <div className="form-field">
        <label htmlFor="shelf-name">棚名 *</label>
        <input
          id="shelf-name"
          type="text"
          className="text-input"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>

      <div className="form-field">
        <label htmlFor="shelf-icon">アイコン（絵文字など）</label>
        <input
          id="shelf-icon"
          type="text"
          className="text-input"
          value={icon}
          onChange={(e) => setIcon(e.target.value)}
        />
      </div>

      <div className="form-field">
        <label htmlFor="shelf-desc">説明</label>
        <textarea
          id="shelf-desc"
          className="textarea"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
        />
      </div>

      <div className="bottom-actions">
        <button type="button" className="button button-primary" onClick={handleSubmit}>保存</button>
      </div>
    </div>
  );
}
