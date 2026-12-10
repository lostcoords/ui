// The queries a person searched with lately, newest first, kept on this device in localStorage under
// a key of the caller's. Storage can refuse (a private window, blocked cookies, a full quota) or
// hold something else under the key: then there is simply no history, and nothing throws.

// Whitespace is the only thing folded: the query goes back into the field as the person typed it.
export function cleanQuery(query) {
  return String(query ?? "")
    .trim()
    .replace(/\s+/g, " ")
}

export function recentQueries(key, storage = globalThis.localStorage) {
  try {
    const stored = JSON.parse(storage.getItem(key) ?? "[]")
    return Array.isArray(stored)
      ? stored.filter((query) => typeof query === "string" && cleanQuery(query))
      : []
  } catch {
    return []
  }
}

// Puts the query first, once, and keeps at most limit. Returns what is kept.
export function rememberQuery(key, query, limit, storage = globalThis.localStorage) {
  const clean = cleanQuery(query)
  if (!clean) return recentQueries(key, storage)
  const kept = [clean, ...recentQueries(key, storage).filter((known) => known !== clean)].slice(
    0,
    Math.max(limit, 1),
  )
  try {
    storage.setItem(key, JSON.stringify(kept))
  } catch {
    // Storage refused: this search goes unremembered.
  }
  return kept
}

export function forgetQueries(key, storage = globalThis.localStorage) {
  try {
    storage.removeItem(key)
  } catch {
    // Storage refused: there was nothing it could hold.
  }
}
