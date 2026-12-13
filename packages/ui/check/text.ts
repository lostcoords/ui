// The sources read as text: a script's own rules (ViewCheck's Script), the names an app uses that the contract
// doesn't publish (Contract.unpublished), and no-store.
import { type Finding, finding as make, type Report } from "./finding.ts"
import { contract, phoneWidth, REMOVED_CONTROLLERS } from "./kit.ts"
import { checkAction, checkClasses, checkController, checkTabindex, UNLOAD } from "./rules.ts"
import { isVariable } from "./stylesheet.ts"

const blank = (text: string) => text.replace(/[^\n]/g, " ")
/** A source with its comments blanked, so lines keep their numbers. */
export const withoutComments = (source: string) =>
  source.replace(/\/\*[\s\S]*?\*\//g, blank).replace(/(?<![:"'`\\/])\/\/[^\n]*/g, blank)

const CLASS_LIST = /classList\.(?:add|remove|toggle)\(\s*((?:["'][^"']*["']\s*,?\s*)+)/
const MEDIA_QUERY = /matchMedia\(\s*(["'`])[^"'`]*?(width|prefers-reduced-motion)[^"'`]*\1\s*\)/
const WIDTH_TEST = /\b(?:innerWidth|clientWidth|viewport|width)\s*[<>]=?\s*(\d+)\b/

const REBUILT: [RegExp, string, string][] = [
  [
    /navigator\.share\b/,
    "navigator.share",
    "navigator.share: <LcShareButton> (or the kit's copy) shares with a fallback",
  ],
  [
    /navigator\.clipboard\.write/,
    "navigator.clipboard.write",
    "a clipboard write: <LcCopyButton> and delegateCopy copy with feedback",
  ],
  [
    /new IntersectionObserver\b/,
    "IntersectionObserver",
    "an IntersectionObserver: mark the element data-lc-in-view-watch (it gets data-lc-in-view and lc-in-view:enter / :leave events, from one shared observer), or render <LcReveal>, <LcLazyFrame> or <LcInfiniteScroll>, which use it",
  ],
  [
    /localStorage.*theme|theme.*localStorage/i,
    "localStorage",
    "a theme kept in localStorage: <LcThemeSwitcher> and setTheme keep it",
  ],
  [/createElement\(\s*["']progress["']/, "progress", "a hand-made <progress>: use <LcProgress>"],
]

/** A script (.ts, .js), line by line with its comments blanked. */
export function checkScript(path: string, source: string): Finding[] {
  const found: Finding[] = []
  const registers = source.includes("registerDialog")
  withoutComments(source)
    .split("\n")
    .forEach((text, index) => {
      const line = index + 1
      const report: Report = (at, rule, message, token) =>
        found.push(make(path, at, rule, message, token))
      const classes = [...(CLASS_LIST.exec(text)?.[1]?.matchAll(/["']([^"']*)["']/g) ?? [])].map(
        ([, list]) => list as string,
      )
      if (classes.includes("hidden"))
        report(
          line,
          "hidden_class",
          "a hidden class: the kit's controls set their own display, which a class fights; set element.hidden",
        )
      checkClasses(
        report,
        classes
          .filter((name) => name !== "hidden")
          .flatMap((list) => list.split(/\s+/))
          .filter(Boolean)
          .map((token) => [token, line] as const),
        { element: "script" },
      )
      for (const match of text.matchAll(
        /setAttribute\(\s*["']data-controller["']\s*,\s*["']([^"']*)["']|dataset\.controller\s*=\s*["'`]([^"'`]*)|data-controller=\\?["']([^"'\\]*)/g,
      ))
        checkController(report, match[1] ?? match[2] ?? match[3], line)
      for (const match of text.matchAll(/data-action=\\?["']([^"'\\]*)/g))
        checkAction(report, match[1], line)
      if (/addEventListener\(\s*["']unload["']|\bonunload\s*=/.test(text))
        report(line, "unload", UNLOAD)
      if (
        /addEventListener\(\s*["']paste["']\s*,\s*\(?\w*\)?\s*=>\s*\{?\s*\w+\.preventDefault\(\)\s*;?\s*\}?\s*\)/.test(
          text,
        )
      )
        report(
          line,
          "paste_blocked",
          "a paste listener that only prevents it blocks pasting, which password managers and people with motor impairments need; let paste through",
        )
      const tab =
        text.match(/\.tabIndex\s*=\s*(\d+)/)?.[1] ??
        text.match(/setAttribute\(\s*["']tabindex["']\s*,\s*["']?(\d+)/)?.[1]
      if (tab) checkTabindex(report, tab, line)
      if (
        /transition(?:Property)?\s*=\s*["'`]all\b|(?<![\w-])transition-all(?![\w-])/.test(text) &&
        !classes.includes("transition-all")
      )
        report(
          line,
          "transition_all",
          "transition: all animates every property, layout ones too; name the properties",
        )
      for (const [pattern, token, message] of REBUILT)
        if (pattern.test(text)) report(line, "rebuilt", message, token)
      if (!registers && /\.showModal\(\)/.test(text))
        report(
          line,
          "rebuilt",
          "showModal() without registerDialog: the dialog never joins the kit's dismiss stack; open it with openDialog, or registerDialog it",
          "showModal",
        )
      viewport(report, text, line)
      for (const [, identifier] of text.matchAll(
        /getControllerForElementAndIdentifier\(.*?,\s*["']([\w-]+)["']\s*\)/g,
      ) as Iterable<[string, string]>)
        if (REMOVED_CONTROLLERS[identifier])
          report(
            line,
            "hand_wired",
            `\`getControllerForElementAndIdentifier(…, "${identifier}")\` looks up a controller that no longer exists; ${REMOVED_CONTROLLERS[identifier]}`,
            identifier,
          )
    })
  return found
}

/** The phone breakpoint and the motion preference, which the kit's viewport helper reads from the tokens the stylesheet uses. */
function viewport(report: Report, text: string, line: number) {
  const found: [string, string][] = [...text.matchAll(new RegExp(MEDIA_QUERY, "g"))].map(
    (match) => [match[0], match[2] as string],
  )
  const width = text.match(WIDTH_TEST)
  if (width && Math.abs(Number(width[1]) - phoneWidth) <= 1) found.push([width[0], "width"])
  for (const [match, kind] of found)
    report(
      line,
      "own_viewport",
      `\`${match}\` reads the ${kind === "prefers-reduced-motion" ? "reduced-motion preference" : "viewport breakpoint"} in the script; import { atLeast, isAtLeast, isSheetViewport, PHONE_QUERY, prefersReducedMotion } from "@lostcoords/ui/helpers/viewport", so JS and CSS agree on them`,
      kind,
    )
}

const variants = contract.variants
const known = new Set([
  ...contract.classes,
  ...contract.utilities,
  ...variants,
  ...contract.controllers,
  ...contract.variables,
  ...contract.attributes,
  ...contract.events,
  ...contract.ids,
])
const wiring = (attribute: string) =>
  [...contract.controllers].some((identifier) =>
    new RegExp(`^data-${identifier}-(?:target|outlet|[\\w-]+-(?:value|class|param))$`).test(
      attribute,
    ),
  )

/** The kit names a source uses that the contract doesn't list, and every private --_lc-* variable: rule 3. */
export function checkNames(path: string, source: string, own: readonly string[]): Finding[] {
  const found: Finding[] = []
  const css = path.endsWith(".css")
  // In a stylesheet a colon starts a pseudo-class; elsewhere it may name an event.
  const pattern = new RegExp(
    `(?<![\\w-])(--_?lc-[a-z][\\w-]*\\w(?:-\\*)?|data-lc-[a-z][\\w-]*\\w|lc-[a-z][\\w-]*\\w${css ? "" : "(?::[a-z]+(?:-[a-z]+)*)?"})`,
    "g",
  )
  source.split("\n").forEach((text, index) => {
    for (const [, name] of text.matchAll(pattern) as Iterable<[string, string]>) {
      const [base, action] = name.split(":") as [string, string | undefined]
      // "lc-menu:choose" is an event; "lc-enabled:hover" a variant; "lc-dialog:open" both known.
      if (known.has(name) || own.includes(name) || (action && variants.has(base))) continue
      if (name.startsWith("--lc-") && isVariable(name)) continue
      if (name.startsWith("data-lc-") && wiring(name)) continue
      found.push(
        name.startsWith("--_lc-")
          ? make(
              path,
              index + 1,
              "private_variable",
              `\`${name}\` is the kit's private variable, which changes in any release; set a published --lc-* variable, or ask the kit to publish one`,
            )
          : make(
              path,
              index + 1,
              "unpublished",
              `\`${name}\` is not in the kit's contract; see CHANGELOG.md for what replaced it, or pass own for the app's own`,
            ),
      )
    }
  })
  return found
}

/** A page whose response says no-store is never kept for Back; an API's or a token's may be. */
export function checkNoStore(path: string, source: string): Finding[] {
  if (/\/(?:api|oauth)\//.test(path)) return []
  return withoutComments(source)
    .split("\n")
    .flatMap((text, index) =>
      /Cache-Control["']?\s*[:,=]\s*["'`][^"'`]*no-store/i.test(text) ||
      /\bcacheControl\s*[:=]\s*["'`][^"'`]*no-store/i.test(text)
        ? [
            make(
              path,
              index + 1,
              "no_store",
              "Cache-Control: no-store keeps the page out of the back-forward cache, so Back reloads it; use private or no-cache, or allow it for a page that must not be kept (one showing a secret)",
            ),
          ]
        : [],
    )
}
