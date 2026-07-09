/**
 * Generates a unique ID.
 * Prefers crypto.randomUUID(); falls back to Date.now() + Math.random()
 * for environments where it is unavailable (e.g. non-secure contexts).
 */
export function generateId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
