// SQLite stores JSON as text strings. These helpers handle serialization.

export function jsonParse<T = unknown>(value: string | null | undefined, fallback: T): T {
  if (!value) return fallback
  if (typeof value !== "string") return value as T
  try {
    return JSON.parse(value)
  } catch {
    return fallback
  }
}

export function jsonStringify(value: unknown): string {
  if (typeof value === "string") return value
  return JSON.stringify(value)
}
