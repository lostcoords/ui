// The kit's own text, from the packs in @lostcoords/ui/locales (config/locales is their source). The host
// says which locale a render is in with connectLocale, as React Aria, MUI and Ant Design take theirs from a
// provider: the app's own text stays the app's, and the kit never keeps a global locale. An override is a
// pack, or part of one, per locale: `connectLocale(() => request.locale, { ja: { ...ja, dialog: { ...ja.dialog, cancel: "やめる" } } })`.
import { locales, type Messages } from "../locales/index.ts"

export type Translate = (key: string, values?: Record<string, unknown>) => string

let current: () => string = () => "en"
let overrides: Record<string, Messages> = {}

/**
 * Sets how a render finds its locale: a function the kit calls at render time, for every string and never cached,
 * so it can read the current request's (tsf's AsyncLocalStorage store, say) and two requests rendering at once never
 * see each other's locale. `packs` replaces strings (and adds a locale) over the kit's own.
 */
export function connectLocale(locale: () => string, packs: Record<string, Messages> = {}): void {
  current = locale
  overrides = packs
}

/** The locale this render is in, as the host says (connectLocale). */
export const locale = (): string => current()

function lookup(messages: Messages | undefined, path: string[]): string | Messages | undefined {
  let node: string | Messages | undefined = messages
  for (const part of path) node = typeof node === "object" ? node[part] : undefined
  return node
}

/** The kit's text for key ("lostcoords.ui.dialog.cancel" or "dialog.cancel"), %{name} filled from values; a count picks one or other. */
export const t: Translate = (key, values = {}) => {
  const path = key.replace(/^lostcoords\.ui\./, "").split(".")
  const name = current()
  let message =
    lookup(overrides[name], path) ??
    lookup(locales[name], path) ??
    lookup(overrides.en, path) ??
    lookup(locales.en, path)
  if (typeof message === "object" && message !== null) {
    const count = Number(values.count)
    message = message[count === 1 && "one" in message ? "one" : "other"] ?? message.other
  }
  if (typeof message !== "string") throw new TypeError(`No translation for ${key}`)
  return message.replace(/%\{(\w+)\}/g, (whole, name: string) =>
    name in values ? String(values[name]) : whole,
  )
}
