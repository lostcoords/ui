/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { attributes, lcClass } from "../attributes.ts"
import type { LcSearchProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { pieceAttrs } from "../root.ts"
import { parse } from "../spec.ts"
import { lcLabel } from "../support.tsx"
import { t } from "../translate.ts"
import { LcButton } from "./button.tsx"
import { glassClasses } from "./glass.tsx"
import { LcIcon } from "./icon.tsx"
import { LcIconButton } from "./icon_button.tsx"

/** The names a shortcut's modifiers take in the hint a server renders. */
const MODIFIERS: Record<string, string> = {
  mod: "Ctrl",
  ctrl: "Ctrl",
  alt: "Alt",
  shift: "Shift",
  meta: "Meta",
}

/** "mod+k" as a server can spell it, "Ctrl K"; lc-search rewrites it for the reader's platform. */
function shortcutHint(shortcut: string): string {
  const keys = shortcut.toLowerCase().split("+")
  const key = keys.pop() as string
  return [...keys.map((modifier) => MODIFIERS[modifier]), key.toUpperCase()].join(" ")
}

function checkShortcut(shortcut: string): void {
  const keys = shortcut.toLowerCase().split("+")
  const key = keys.pop() ?? ""
  if (
    /^[a-z0-9]$/.test(key) &&
    keys.length > 0 &&
    keys.every((modifier) => modifier in MODIFIERS) &&
    keys.join(" ") !== "shift"
  )
    return
  throw new TypeError(
    `Invalid shortcut: ${JSON.stringify(shortcut)}. Expected a letter or digit with a modifier, such as "mod+k"`,
  )
}

/** The recent queries or results, which lc-search fills from the device while the field is empty. */
function history(id: string, items: string): Html {
  const titleId = `${id}-history-title`
  const results = items === "results"
  const content = [
    <LcIcon name="clock" />,
    <span {...pieceAttrs("search_result", "text", {}, null)}>
      <span {...pieceAttrs("search_result", "title", {}, null)} />
      {results ? <span {...pieceAttrs("search_result", "detail", {}, null)} /> : null}
    </span>,
    <LcIcon name="arrow-turn-down-left" data-slot="search-result-enter" />,
  ]
  const row = results ? (
    <a {...pieceAttrs("search", "recent", {}, null, { class: "lc-search-result", href: "#" })}>
      {content}
    </a>
  ) : (
    <button
      {...pieceAttrs("search", "recent", {}, null, {
        class: "lc-search-result",
        type: "button",
      })}
    >
      {content}
    </button>
  )
  return (
    <div hidden="hidden" role="group" aria-labelledby={titleId} data-slot="search-history">
      <div data-slot="search-history-header">
        <p id={titleId} data-slot="search-group-title">
          {t(results ? "lostcoords.ui.search.recent_results" : "lostcoords.ui.search.recent")}
        </p>
        <LcButton variant="ghost" size="sm" data-slot="search-history-clear">
          {t("lostcoords.ui.search.forget")}
        </LcButton>
      </div>
      <div data-slot="search-history-list" />
      <template data-slot="search-history-row">
        <div>
          {row}
          <LcIconButton
            label={t("lostcoords.ui.search.remove", { label: "%{label}" })}
            icon="x-mark"
            size="sm"
            data-slot="search-history-remove"
          />
        </div>
      </template>
    </div>
  )
}

/** The dialog: the field and its clear button in a bar, the panel of results over them. */
function dialog(
  id: string,
  label: unknown,
  src: unknown,
  param: unknown,
  placeholder: unknown,
  content: Child,
  recent: Html | null,
  anchored: boolean,
): Html {
  const input = (
    <input
      type="search"
      name={param as string}
      class="lc-search-input"
      placeholder={placeholder as string}
      autocomplete="off"
      autocapitalize="off"
      spellcheck="false"
      enterkeyhint="search"
      aria-label={label as string}
      data-slot="search-input"
    />
  )
  const clear = (
    <LcIconButton
      label={t("lostcoords.ui.search.clear")}
      icon="x-circle"
      size="sm"
      shape="round"
      hidden
      data-slot="search-clear"
    />
  )
  return (
    <dialog
      id={id}
      class={lcClass("lc-search", anchored ? "anchored" : null)}
      aria-label={label as string}
      data-slot="search-dialog"
    >
      <div class="lc-search-stack" data-slot="search-stack" data-lc-search-dismiss="">
        <form action={src as string} method="get" role="search" data-slot="search-form">
          <div class={`lc-search-bar ${glassClasses()}`} data-slot="search-bar">
            <LcIcon name="magnifying-glass" data-slot="search-glyph" />
            {input}
            {clear}
          </div>
          <LcButton variant="ghost" size="sm" data-slot="search-cancel">
            {t("lostcoords.ui.search.cancel")}
          </LcButton>
        </form>
        <div class={`lc-search-panel ${glassClasses("panel")}`} data-slot="search-panel">
          {recent}
          <div data-slot="search-results">{content}</div>
          <p hidden="hidden" data-slot="search-empty" />
        </div>
        <p class="lc-sr-only" role="status" aria-atomic="true" data-slot="search-status" />
      </div>
    </dialog>
  )
}

/** A search trigger that opens a full-screen search over the page. */
export function LcSearch({ children, ...props }: LcSearchProps): Html {
  const [options, rest] = parse("search", "LcSearch", props)
  const { label, src, param, triggerLabel, empty, shortcut, id } = options
  const { history: keep, historyLimit: limit, historyItems: items, anchored, variant } = options
  for (const [name, value] of Object.entries({
    label,
    triggerLabel,
    param,
    id,
    empty,
  }))
    lcLabel(value, name)
  if (!(limit > 0)) throw new TypeError("LcSearch: historyLimit must be a positive number")
  if (typeof keep === "string") lcLabel(keep, "history")
  if (items !== "queries" && !keep) throw new TypeError("LcSearch: historyItems needs history")
  const key = keep === true ? `lc-search:${id}` : keep
  const placeholder = options.placeholder ?? label
  if (shortcut) checkShortcut(shortcut)

  const trigger = (
    <button
      type="button"
      class={lcClass("lc-search-trigger", variant === "default" ? null : variant)}
      aria-haspopup="dialog"
      aria-controls={id}
      data-slot="search-trigger"
    >
      {variant === "plain" ? null : <LcIcon name="magnifying-glass" />}
      <span>{triggerLabel}</span>
      {shortcut ? (
        <kbd aria-hidden="true" data-slot="search-shortcut">
          {shortcutHint(shortcut)}
        </kbd>
      ) : null}
    </button>
  )
  const root = {
    slot: "search",
    lc_lazy_controller: "lc-search",
    lc_search_src: src,
    lc_search_param: param,
    lc_search_shortcut: shortcut,
    lc_search_empty: empty,
    lc_search_error_text: t("lostcoords.ui.search.error"),
    lc_search_one: t("lostcoords.ui.search.results.one", { count: "%{count}" }),
    lc_search_other: t("lostcoords.ui.search.results.other", { count: "%{count}" }),
    lc_search_history: key || null,
    lc_search_history_limit: key ? limit : null,
    lc_search_history_items: key && items !== "queries" ? items : null,
    lc_search_anchored: anchored ? true : null,
  }
  return (
    <div {...attributes({ class: "lc-search-host", data: root }, rest)}>
      {trigger}
      {dialog(
        id,
        label,
        src,
        param,
        placeholder,
        children,
        key ? history(id, items) : null,
        Boolean(anchored),
      )}
    </div>
  )
}
