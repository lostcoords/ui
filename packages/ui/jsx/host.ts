// What a server knows that a Rails helper reads from its request or the engine: the page's path and
// query (a table's sort links), and the emoji catalog (a picker's names and where it is served). A
// component that needs any of it takes it as its third argument; what holds for every render is
// connected once with connectHost, and a render's own argument wins.

/** A query's values by name: a name that repeats (`?tag=a&tag=b`) holds all its values, in order. */
export type Query = Record<string, string | string[]>

/** The query of a URLSearchParams, or of any pairs, with no repeated name lost: `Object.fromEntries` keeps only the last. */
export function queryOf(pairs: Iterable<[string, string]>): Query {
  const query: Query = {}
  for (const [name, value] of pairs) {
    const held = query[name]
    query[name] = held === undefined ? value : [...(Array.isArray(held) ? held : [held]), value]
  }
  return query
}

export type Host = {
  /** The page's path, as Rails' request.path: a sort link's target. "/" when absent. */
  path?: string
  /** The page's query, as Rails' request.query_parameters (see queryOf for a URLSearchParams): kept on a sort link. */
  query?: Query
  /** An emoji's name in the reader's language; the emoji itself without one. */
  emojiName?: (emoji: string) => string
  /** Where the emoji catalog is served, for a picker given no catalog_url:. */
  catalogPath?: string
}

let connected: () => Host = () => ({})

/**
 * Connects what every render shares, such as the emoji catalog, as a function the kit calls at render time, on
 * every use and never cached: a server reads it from the request it is rendering (tsf's AsyncLocalStorage store, say),
 * so two requests rendering at once never see each other's host. A later call replaces the earlier one.
 */
export function connectHost(host: () => Host): void {
  connected = host
}

/** The connected host with a render's own on top. */
export function hostOf(passed: Host = {}): Host {
  return { ...connected(), ...passed }
}

/** Forgets what connectHost set: a test's, so the next one starts as a server that connected nothing. */
export function resetHost(): void {
  connected = () => ({})
}
