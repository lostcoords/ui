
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
  }
  return kept
}

export function forgetQueries(key, storage = globalThis.localStorage) {
  try {
    storage.removeItem(key)
  } catch {
  }
}

const sameSite = (url) => {
  try {
    const base = globalThis.location?.href ?? "http://localhost/"
    return new URL(url, base).origin === new URL(base).origin
  } catch {
    return false
  }
}

export function recentResults(key, storage = globalThis.localStorage) {
  try {
    const stored = JSON.parse(storage.getItem(key) ?? "[]")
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

export function rememberResult(key, result, limit, storage = globalThis.localStorage) {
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
    storage.setItem(key, JSON.stringify(kept))
  } catch {
  }
  return kept
}
