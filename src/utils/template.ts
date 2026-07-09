import type { VariableSetting } from "../types";

// {{variable_name}} — allowed characters: a-z A-Z 0-9 _ -
const VARIABLE_PATTERN = "\\{\\{([a-zA-Z0-9_-]+)\\}\\}";

function freshRegex(): RegExp {
  // A fresh RegExp instance is created per call so callers never share
  // (and accidentally corrupt) lastIndex state on a module-level global regex.
  return new RegExp(VARIABLE_PATTERN, "g");
}

/** Detects {{variable_name}} occurrences in body, de-duplicated, in first-seen order. */
export function extractVariables(body: string): string[] {
  const regex = freshRegex();
  const seen = new Set<string>();
  const ordered: string[] = [];
  let match: RegExpExecArray | null = regex.exec(body);
  while (match !== null) {
    const key = match[1];
    if (!seen.has(key)) {
      seen.add(key);
      ordered.push(key);
    }
    match = regex.exec(body);
  }
  return ordered;
}

/**
 * Replaces every {{variable_name}} in body with the matching value.
 * Variables missing from `values` are replaced with an empty string.
 * variableSettings not present in the body, and body variables not present
 * in variableSettings, are simply ignored by this function (see spec section 8).
 */
export function renderTemplate(body: string, values: Record<string, string>): string {
  const regex = freshRegex();
  return body.replace(regex, (_whole, key: string) => {
    return Object.prototype.hasOwnProperty.call(values, key) ? values[key] : "";
  });
}

/**
 * Preview-specific rendering: unfilled REQUIRED variables keep their literal
 * {{key}} placeholder (so the preview highlights what's still missing),
 * while unfilled optional variables render as an empty string.
 * Once every required value is present, this produces the same string as
 * the final rendered/copied prompt.
 */
export function renderPreview(
  body: string,
  variableSettings: VariableSetting[],
  values: Record<string, string>
): string {
  const regex = freshRegex();
  const byKey = new Map(variableSettings.map((v) => [v.key, v]));
  return body.replace(regex, (whole, key: string) => {
    const value = values[key];
    if (value) return value;
    const setting = byKey.get(key);
    if (setting?.required) return whole;
    return "";
  });
}

export function hasMissingRequiredValues(
  variableSettings: VariableSetting[],
  values: Record<string, string>
): boolean {
  return variableSettings.some((v) => v.required && !(values[v.key] ?? "").trim());
}

const TEXTAREA_KEYWORDS = [
  "text",
  "source",
  "code",
  "document",
  "content",
  "body",
  "context",
  "constraints",
  "include",
  "avoid",
  "questions",
];

/** Auto-detects text vs. textarea based on keywords contained in the variable name. */
export function detectInputType(key: string): VariableSetting["inputType"] {
  const lower = key.toLowerCase();
  return TEXTAREA_KEYWORDS.some((kw) => lower.includes(kw)) ? "textarea" : "text";
}

interface StandardVariableDef {
  label: string;
  inputType: VariableSetting["inputType"];
}

const STANDARD_VARIABLES: Record<string, StandardVariableDef> = {
  role: { label: "役割", inputType: "text" },
  topic: { label: "テーマ", inputType: "text" },
  goal: { label: "目的", inputType: "text" },
  target: { label: "対象", inputType: "text" },
  audience: { label: "対象読者", inputType: "text" },
  format: { label: "出力形式", inputType: "text" },
  output_format: { label: "出力形式", inputType: "text" },
  tone: { label: "文体", inputType: "text" },
  constraints: { label: "制約", inputType: "textarea" },
  context: { label: "背景", inputType: "textarea" },
  source_text: { label: "対象本文", inputType: "textarea" },
  code: { label: "コード", inputType: "textarea" },
  questions: { label: "知りたいこと", inputType: "textarea" },
  review_points: { label: "レビュー観点", inputType: "textarea" },
  must_include: { label: "必ず含めること", inputType: "textarea" },
  must_avoid: { label: "避けること", inputType: "textarea" },
};

/**
 * Detects variables in `body` and merges them with `existing` settings:
 * - variables still present keep their existing configuration (key match)
 * - newly detected variables get an auto-generated configuration
 * - variables no longer present in body are dropped (excluded on save,
 *   per spec section 8's permitted behavior)
 */
export function buildVariableSettings(
  body: string,
  existing: VariableSetting[]
): VariableSetting[] {
  const detectedKeys = extractVariables(body);
  const existingByKey = new Map(existing.map((v) => [v.key, v]));

  return detectedKeys.map((key, index) => {
    const prev = existingByKey.get(key);
    if (prev) {
      return { ...prev, sortOrder: index };
    }
    const standard = STANDARD_VARIABLES[key];
    return {
      key,
      label: standard?.label ?? key,
      inputType: standard?.inputType ?? detectInputType(key),
      required: true,
      placeholder: "",
      helpText: "",
      defaultValue: "",
      sensitive: false,
      sortOrder: index,
    };
  });
}
