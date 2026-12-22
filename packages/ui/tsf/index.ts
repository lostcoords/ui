// @lostcoords/ui/tsf: the kit as a tsf plugin, `new App({ routes, plugins: [lostcoordsUi()] })`. The types below are
// the plugin contract this adapter expects, declared here so the kit needs no tsf package: an app's tsc checks that
// they match.
import { connectHost, type Host, queryOf } from "../jsx/host.ts"
import { connectLocale } from "../jsx/translate.ts"

/** The names of the fields a request validates, or undefined when it doesn't only validate. */
export type ValidationReader = (request: Request) => readonly string[] | undefined

/** What tsf gives a plugin's setup. */
export interface PluginApi {
  /** The request being handled, or undefined outside one, such as in a job. */
  request(): Request | undefined
  /** The locale of the request being handled, or undefined when the app has no I18n or no request runs. */
  locale(): string | undefined
  /** Register how to tell a request that only validates; ctx.validating and ctx.touchedFields read it. */
  validation(reader: ValidationReader): void
  /** Register Stimulus controllers that the plugin owns, by prefix, so the check of the app's views skips them. */
  stimulusControllers(options: { prefix: string }): void
}

/** A tsf plugin. */
export interface Plugin {
  name: string
  setup(api: PluginApi): void
}

/** Live validation's headers, as lc_form_with's forms send them (lib/lostcoords/ui/validation.rb). */
const VALIDATE_HEADER = "X-Lc-Validate"
const TOUCHED_HEADER = "X-Lc-Touched"

/**
 * The fields a person has changed, from X-Lc-Validate and X-Lc-Touched, as Rails' lc_touched_fields reads them:
 * space-separated, percent-decoded, each once. A name that doesn't decode is skipped. Undefined without X-Lc-Validate.
 * @param {Request} request
 * @returns {readonly string[] | undefined}
 */
function touchedFields(request: Request): readonly string[] | undefined {
  const validate = request.headers.get(VALIDATE_HEADER)
  if (validate === null) return undefined

  const names = new Set<string>()
  for (const encoded of `${validate} ${request.headers.get(TOUCHED_HEADER) ?? ""}`.split(/\s+/)) {
    if (!encoded) continue
    try {
      names.add(decodeURIComponent(encoded))
    } catch {
      // A malformed escape, such as "%E0%A4%A": the name is skipped.
    }
  }
  return [...names]
}

/**
 * The kit as a tsf plugin: renders take the request's locale, path and query, live validation's headers tell
 * ctx.validating and ctx.touchedFields, and the check of the app's views leaves the kit's lc-* controllers to the kit.
 * @returns {Plugin}
 */
export function lostcoordsUi({
  host,
  packs,
}: {
  host?: () => Host
  packs?: Parameters<typeof connectLocale>[1]
} = {}): Plugin {
  return {
    name: "@lostcoords/ui",

    setup(api: PluginApi): void {
      connectLocale(() => api.locale() ?? "en", packs)

      connectHost(() => {
        const request = api.request()
        if (!request) return host?.() ?? {}
        const url = new URL(request.url)
        return { path: url.pathname, query: queryOf(url.searchParams), ...host?.() }
      })

      api.validation(touchedFields)
      api.stimulusControllers({ prefix: "lc-" })
    },
  }
}
