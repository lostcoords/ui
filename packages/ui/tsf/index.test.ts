// The tsf plugin against a fake PluginApi: no tsf runs here (types.fixture.ts holds its types to tsf's contract).
import { afterEach, describe, expect, test } from "bun:test"
import { hostOf, resetHost } from "../jsx/host.ts"
import { connectLocale, locale, t } from "../jsx/translate.ts"
import { lostcoordsUi, type PluginApi, type ValidationReader } from "./index.ts"

/**
 * Sets the plugin up against a fake api, with the request and locale a test changes.
 * @returns {{ state: { request?: Request, locale?: string }, reader: ValidationReader, prefixes: string[] }}
 */
function setUp(options?: Parameters<typeof lostcoordsUi>[0]) {
  const state: { request?: Request; locale?: string } = {}
  const prefixes: string[] = []
  let reader: ValidationReader | undefined
  const api: PluginApi = {
    request: () => state.request,
    locale: () => state.locale,
    validation: (given) => {
      reader = given
    },
    stimulusControllers: (options) => {
      prefixes.push(options.prefix)
    },
  }

  lostcoordsUi(options).setup(api)
  if (!reader) throw new Error("the plugin registered no validation reader")
  return { state, reader, prefixes }
}

/**
 * A request with the given headers.
 * @param {Record<string, string>} headers
 * @returns {Request}
 */
const post = (headers: Record<string, string>): Request =>
  new Request("https://example.test/posts", { method: "POST", headers })

afterEach(() => {
  resetHost()
  connectLocale(() => "en")
})

describe("lostcoordsUi", () => {
  test("is named for the package", () => {
    expect(lostcoordsUi().name).toBe("@lostcoords/ui")
  })

  test("renders take the request's locale, and English with none", () => {
    const plugin = setUp()
    expect(locale()).toBe("en")
    plugin.state.locale = "ja"
    expect(locale()).toBe("ja")
  })

  test("renders take the request's path and query, every value of a repeated name kept", () => {
    const plugin = setUp()
    expect(hostOf()).toEqual({})
    plugin.state.request = new Request("https://example.test/projects?sort=name&tag=a&tag=b")
    expect(hostOf()).toEqual({ path: "/projects", query: { sort: "name", tag: ["a", "b"] } })
  })

  test("keeps app assets and translations alongside request settings", () => {
    const plugin = setUp({
      host: () => ({ catalogPath: "/catalog", image: (src) => ({ src }) }),
      packs: { en: { dialog: { cancel: "Go back" } } },
    })
    plugin.state.request = new Request("https://example.test/projects")
    expect(hostOf().path).toBe("/projects")
    expect(hostOf().catalogPath).toBe("/catalog")
    expect(hostOf().image?.("cover")).toEqual({ src: "cover" })
    expect(t("dialog.cancel")).toBe("Go back")
  })

  test("leaves the lc- controllers to the kit", () => {
    expect(setUp().prefixes).toEqual(["lc-"])
  })
})

describe("the validation reader", () => {
  test("a request without X-Lc-Validate doesn't validate, X-Lc-Touched alone or not", () => {
    const reader = setUp().reader
    expect(reader(post({}))).toBeUndefined()
    expect(reader(post({ "X-Lc-Touched": "post[title]" }))).toBeUndefined()
  })

  test("names the fields of both headers, each once, an empty X-Lc-Validate too", () => {
    const reader = setUp().reader
    expect(
      reader(post({ "X-Lc-Validate": "post[title]", "X-Lc-Touched": "post[body]  post[title]" })),
    ).toEqual(["post[title]", "post[body]"])
    expect(reader(post({ "X-Lc-Validate": "" }))).toEqual([])
  })

  test("percent-decodes each name and keeps a plus as it is", () => {
    const reader = setUp().reader
    expect(
      reader(post({ "X-Lc-Validate": "post%5Btitle%5D", "X-Lc-Touched": "a%20b c+d caf%C3%A9" })),
    ).toEqual(["post[title]", "a b", "c+d", "café"])
  })

  test("skips a name that doesn't decode", () => {
    const reader = setUp().reader
    expect(
      reader(post({ "X-Lc-Validate": "post[title] %zz", "X-Lc-Touched": "%E0%A4%A x" })),
    ).toEqual(["post[title]", "x"])
  })
})
