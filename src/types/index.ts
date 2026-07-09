export type Shelf = {
  id: string;
  name: string;
  icon?: string;
  description?: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  schemaVersion: 1;
};

export type VariableSetting = {
  key: string;
  label: string;
  inputType: "text" | "textarea";
  required: boolean;
  placeholder?: string;
  helpText?: string;
  defaultValue?: string;
  sensitive?: boolean;
  sortOrder: number;
};

export type Prompt = {
  id: string;
  title: string;
  body: string;
  shelfId: string;
  tags: string[];
  memo?: string;

  targetModel?: "ChatGPT" | "Claude" | "Gemini" | "Codex" | "Other" | "";
  outputType?: "Markdown" | "Table" | "JSON" | "Code" | "PlainText" | "Other" | "";

  favorite: boolean;
  archived: boolean;

  usageCount: number;
  rawCopyCount: number;
  renderedCopyCount: number;

  variableSettings: VariableSetting[];

  createdAt: string;
  updatedAt: string;
  lastUsedAt?: string;

  schemaVersion: 1;
};

export type Settings = {
  id: "main";
  theme: "system" | "light" | "dark";
  defaultShelfId: string;
  showSensitiveWarning: boolean;
  lastBackupAt?: string;
  schemaVersion: 1;
};

export type ExportData = {
  app: "Prompt Shelf";
  schemaVersion: 1;
  exportedAt: string;
  shelves: Shelf[];
  prompts: Prompt[];
  settings: Settings;
};
