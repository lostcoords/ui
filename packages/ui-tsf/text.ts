// The kit's text in tsf's i18n. The core reads its text through translator(); tsf keeps the same text
// under `ui` in its locales (camelCase keys, as tsf writes them), which `uiMessages` supplies.
import { translator } from "@lostcoords/ui/html"
import { locales, type Messages } from "@lostcoords/ui/html/generated/locales.ts"

const camel = (key: string) => key.replace(/_(\w)/g, (_, letter: string) => letter.toUpperCase())

function camelKeys(messages: Messages): Messages {
  return Object.fromEntries(
    Object.entries(messages).map(([key, value]) => [
      camel(key),
      typeof value === "string" ? value : camelKeys(value),
    ]),
  )
}

/** The kit's text by locale, with tsf's key style: tsf's locales hold it as `ui`, as `{ ...tsf.en, ui: uiMessages.en }`. */
export const uiMessages: Record<string, Messages> = Object.fromEntries(
  Object.entries(locales).map(([locale, messages]) => [locale, camelKeys(messages)]),
)

/** The key tsf holds a kit key under: lostcoords.ui.field.error_prefix is ui.field.errorPrefix. */
export const tsfKey = (key: string): string =>
  `ui.${key.replace(/^(lostcoords\.)?(ui\.)?/, "").split(".").map(camel).join(".")}`

/** Makes the kit's text come from tsf's `frameworkText`, so it follows the app's locale. Call it once, where tsf's ui is set up. */
export function connectFrameworkText(
  frameworkText: (key: string, params?: Record<string, string | number>) => string,
): void {
  translator((key, values = {}) =>
    frameworkText(
      tsfKey(key),
      Object.fromEntries(
        Object.entries(values).map(([name, value]) => [
          name,
          typeof value === "number" ? value : String(value),
        ]),
      ),
    ),
  )
}
