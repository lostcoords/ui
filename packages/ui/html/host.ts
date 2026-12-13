// What a server knows that a Rails helper reads from its request or the engine: the page's path and
// query (a table's sort links), and the emoji catalog (a picker's names and where it is served). A
// component that needs any of it takes it as its third argument; what holds for every render is
// connected once with connectHost, and a render's own argument wins.

export type Host = {
  /** The page's path, as Rails' request.path: a sort link's target. "/" when absent. */
  path?: string
  /** The page's query, as Rails' request.query_parameters: kept on a sort link. */
  query?: Record<string, string>
  /** An emoji's name in the reader's language; the emoji itself without one. */
  emojiName?: (emoji: string) => string
  /** Where the emoji catalog is served, for a picker given no catalog_url:. */
  catalogPath?: string
}

let connected: Host = {}

/** Sets what every render shares, such as the emoji catalog; a later call adds to it. */
export function connectHost(host: Host): void {
  connected = { ...connected, ...host }
}

/** The connected host with a render's own on top. */
export function hostOf(passed: Host = {}): Host {
  return { ...connected, ...passed }
}
