// The kit's own text, from the locales bin/spec --generate reads out of config/locales. A renderer
// that has its own i18n passes its function to translator(); the default reads these, in the locale
// set by locale(), and in English for a key a locale does not ship.
import { locales, type Messages } from "./generated/locales.ts"

export type Translate = (key: string, values?: Record<string, unknown>) => string

const state: { locale: string; translate?: Translate } = { locale: "en" }

/** The locale the kit's text is read in. */
export function locale(name?: string): string {
  if (name) state.locale = name
  return state.locale
}

/** Replaces the kit's translations with the renderer's own: a function from a key under lostcoords.ui to text. */
export function translator(translate?: Translate): void {
  state.translate = translate
}

function lookup(messages: Messages | undefined, path: string[]): string | Messages | undefined {
  let node: string | Messages | undefined = messages
  for (const part of path) node = typeof node === "object" ? node[part] : undefined
  return node
}

/** The kit's text for key ("lostcoords.ui.dialog.cancel" or "dialog.cancel"), %{name} filled from values; a count picks one or other. */
export const t: Translate = (key, values = {}) => {
  if (state.translate) return state.translate(key, values)
  const path = key.replace(/^lostcoords\.ui\./, "").split(".")
  let message = lookup(locales[state.locale], path) ?? lookup(locales.en, path)
  if (typeof message === "object" && message !== null) {
    const count = Number(values.count)
    message = message[count === 1 && "one" in message ? "one" : "other"] ?? message.other
  }
  if (typeof message !== "string") throw new TypeError(`No translation for ${key}`)
  return message.replace(/%\{(\w+)\}/g, (whole, name: string) =>
    name in values ? String(values[name]) : whole,
  )
}
