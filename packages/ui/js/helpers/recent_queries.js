// The queries a person searched with lately, newest first, kept on this device in localStorage under
// a key of the caller's. Storage can refuse (a private window, blocked cookies, a full quota) or
// hold something else under the key: then there is simply no history, and nothing throws.

// Read the browser getter inside the same guard as the operation. It can throw on its own.
function getStorage(storage = globalThis.localStorage) {
  return storage
}

// Whitespace is the only thing folded: the query goes back into the field as the person typed it.
export function cleanQuery(query) {
  return String(query ?? "")
    .trim()
    .replace(/\s+/g, " ")
}

export function recentQueries(key, storage) {
  try {
    const stored = JSON.parse(getStorage(storage).getItem(key) ?? "[]")
    return Array.isArray(stored)
      ? stored.filter((query) => typeof query === "string" && cleanQuery(query))
      : []
  } catch {
    return []
  }
}

// Puts the query first, once, and keeps at most limit. Returns what is kept.
export function rememberQuery(key, query, limit, storage) {
  const clean = cleanQuery(query)
  if (!clean) return recentQueries(key, storage)
  const kept = [clean, ...recentQueries(key, storage).filter((known) => known !== clean)].slice(
    0,
    Math.max(limit, 1),
  )
  try {
    getStorage(storage).setItem(key, JSON.stringify(kept))
  } catch {
    // Storage refused: this search goes unremembered.
  }
  return kept
}

// Another tab may have changed the list since it was painted. Match the selected
// destination or query against the current storage, never against a stale index.
export function forgetRecent(key, value, results, storage) {
  try {
    const store = getStorage(storage)
    const entries = JSON.parse(store.getItem(key) ?? "[]")
    if (!Array.isArray(entries)) return
    const kept = entries.filter((entry) => (results ? entry?.url : entry) !== value)
    if (kept.length === entries.length) return
    if (kept.length) store.setItem(key, JSON.stringify(kept))
    else store.removeItem(key)
  } catch {
    // Leave the visible list intact if the browser refuses the write.
  }
}

export function forgetQueries(key, storage) {
  try {
    getStorage(storage).removeItem(key)
  } catch {
    // Storage refused: there was nothing it could hold.
  }
}

// The results a person opened lately, { url, title, detail }, newest first, under the same kind of
// key. Only a link on this site comes back, so what storage holds never becomes a link elsewhere.
const sameSite = (url) => {
  try {
    const base = globalThis.location?.href ?? "http://localhost/"
    return new URL(url, base).origin === new URL(base).origin
  } catch {
    return false
  }
}

export function recentResults(key, storage) {
  try {
    const stored = JSON.parse(getStorage(storage).getItem(key) ?? "[]")
    if (!Array.isArray(stored)) return []
    return stored
      .filter((entry) => typeof entry?.url === "string" && typeof entry.title === "string")
      .filter((entry) => entry.title.trim() && sameSite(entry.url))
      .map(({ url, title, detail }) => ({
        url,
        title,
        detail: typeof detail === "string" ? detail : "",
      }))
  } catch {
    return []
  }
}

// Puts the result first, once by its URL, and keeps at most limit. Returns what is kept.
export function rememberResult(key, result, limit, storage) {
  const entry = {
    url: String(result?.url ?? ""),
    title: cleanQuery(result?.title),
    detail: cleanQuery(result?.detail),
  }
  if (!entry.title || !entry.url || !sameSite(entry.url)) return recentResults(key, storage)
  const kept = [entry, ...recentResults(key, storage).filter(({ url }) => url !== entry.url)].slice(
    0,
    Math.max(limit, 1),
  )
  try {
    getStorage(storage).setItem(key, JSON.stringify(kept))
  } catch {
    // Storage refused: this result goes unremembered.
  }
  return kept
}
