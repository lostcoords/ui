/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { type Attrs, attributes, flat, merge } from "../attributes.ts"
import type { EmojiPickerProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { lcLabel } from "../support.tsx"
import { t } from "../translate.ts"
import { lcButton } from "./button.tsx"
import { lcInput } from "./input.tsx"
import { lcMenu } from "./menu.tsx"
import { lcMenuRadio } from "./menu_item.tsx"
import { lcPickerPanel, type PickerPanelBuilder } from "./picker_panel.tsx"
import { lcSpinner } from "./spinner.tsx"
import { lcToggleGroup, lcToggleGroupItem } from "./toggle_group.tsx"

/** What a server supplies that the Rails helper reads from the engine's catalog. */
export type EmojiCatalogHost = {
  /** An emoji's name in the reader's language (the preview and each option are named by it); the emoji itself without one. */
  emojiName?: (emoji: string) => string
  /** Where the catalog is served, for a picker given no catalog_url:. */
  catalogPath?: string
}

let connected: EmojiCatalogHost = {}

/** The catalog a server connects once, for every picker it renders; a picker's own third argument wins. */
export function emojiCatalog(host: EmojiCatalogHost): void {
  connected = host
}

const TONE_MODIFIERS = ["", "🏻", "🏼", "🏽", "🏾", "🏿"]
const TONE_NAMES = ["default", "light", "medium_light", "medium", "medium_dark", "dark"]

/** The catalog's categories, each with the glyph on its tab. */
const CATEGORIES: [key: string, icon: string][] = [
  ["smileys_emotion", "😀"],
  ["people_body", "🧑"],
  ["animals_nature", "🐻"],
  ["food_drink", "🍔"],
  ["travel_places", "🚗"],
  ["activities", "⚽"],
  ["objects", "💡"],
  ["symbols", "🔣"],
  ["flags", "🏁"],
]

const text = (key: string, values?: Record<string, unknown>) =>
  t(`lostcoords.ui.emoji_picker.${key}`, values)

/** A titled run of options. The heading is for the eye: the group is named by aria-label. */
function section(
  key: string | null,
  title: string,
  count: number,
  hidden: boolean,
  content: Child = null,
): Html {
  return (
    <section
      {...attributes(
        {
          role: "group",
          aria: { label: title },
          data: { slot: "emoji-picker-section", section: key },
        },
        { hidden: hidden ? true : null },
      )}
    >
      <header aria-hidden="true">
        <h3>{title}</h3>
        <span data-slot="emoji-picker-count">{count}</span>
      </header>
      <div data-slot="emoji-picker-grid">{content}</div>
    </section>
  )
}

function panel(
  id: string,
  label: string,
  size: unknown,
  selected: string,
  selectedName: string | null,
  recent: string[],
  panelAttributes: Attrs,
  nameOf: (emoji: string) => string,
): Html {
  return lcPickerPanel(
    attributes(panelAttributes, { id, label, size }) as never,
    (panelParts: PickerPanelBuilder) => [
      panelParts.search({}, [
        lcInput({
          type: "search",
          variant: "filled",
          icon: "magnifying-glass",
          autocomplete: "off",
          autocapitalize: "off",
          spellcheck: false,
          enterkeyhint: "search",
          placeholder: text("search_placeholder"),
          aria: { label: text("search_label") },
          class: "lc-emoji-picker-search",
          input_attributes: { data: { slot: "picker-panel-search-input" } },
        } as never),
        lcMenu(
          {
            id: `${id}-tones`,
            label: text("skin_tone"),
            trigger: <span data-slot="emoji-picker-tone-glyph">✋</span>,
            trigger_attributes: { class: "lc-emoji-picker-tones" },
          } as never,
          () =>
            TONE_NAMES.map((tone, index) =>
              lcMenuRadio({
                label: text(`skin_tones.${tone}`),
                checked: index === 0,
                value: index,
                leading: `✋${TONE_MODIFIERS[index]}`,
              } as never),
            ),
        ),
      ]),
      panelParts.tabs(
        {},
        lcToggleGroup({ label: text("categories_nav"), as: "nav", scroll: true } as never, () => [
          lcToggleGroupItem({
            label: "🕘",
            href: "#",
            hidden: recent.length === 0,
            aria: { label: text("recently_used") },
            data: { target_section: "recent" },
          } as never),
          ...CATEGORIES.map(([key, icon]) =>
            lcToggleGroupItem({
              label: icon,
              href: "#",
              aria: { label: text(`categories.${key}`) },
              data: { target_section: key },
            } as never),
          ),
        ]),
      ),
      panelParts.body({}, [
        <div role="listbox" aria-label={label} data-slot="emoji-picker-options">
          {section(
            "recent",
            text("recently_used"),
            recent.length,
            recent.length === 0,
            recent.map((emoji) => {
              const name = nameOf(emoji)
              return (
                <button
                  {...flat({
                    type: "button",
                    role: "option",
                    tabindex: -1,
                    title: name,
                    aria: { selected: emoji === selected, label: name },
                    data: { emoji, search: emoji, search_name: name },
                  })}
                >
                  {emoji}
                </button>
              )
            }),
          )}
          {section(null, text("search_results"), 0, true)}
        </div>,
        <div hidden="hidden" data-slot="picker-panel-loading">
          {lcSpinner({ label: text("loading") } as never)}
        </div>,
        <p hidden="hidden" data-slot="picker-panel-error">
          {text("load_error")} {lcButton({ variant: "secondary", size: "sm" }, text("retry"))}
        </p>,
        <p hidden="hidden" data-slot="picker-panel-empty">
          {text("no_results")}
        </p>,
        <p
          class="lc-sr-only"
          role="status"
          data-slot="picker-panel-status"
          data-template={text("results", { count: "%{count}" })}
        />,
      ]),
      panelParts.footer({ class: "lc-emoji-picker-preview" }, [
        <span data-slot="emoji-picker-preview-emoji">{selected}</span>,
        <span data-slot="emoji-picker-preview-name">{selectedName}</span>,
      ]),
    ],
  )
}

/**
 * An emoji as a form value: the quick choices, then a button that opens every emoji in a picker panel.
 * The third argument (after the content a picker has none of) holds what Rails reads from its catalog: the names of emoji and where the catalog is served.
 */
export function lcEmojiPicker(
  props: EmojiPickerProps,
  _content: null | undefined = null,
  passed: EmojiCatalogHost = {},
): Html {
  const host = { ...connected, ...passed }
  const [options, given] = parse("emoji_picker", "lc_emoji_picker", props)
  const { name, label, value, recent_scope: recentScope, auto_submit: autoSubmit, size } = options
  lcLabel(name, "name")
  lcLabel(label, "label")
  const nameOf = (emoji: string) => host.emojiName?.(emoji) ?? emoji
  const quick: string[] = [...new Set<string>(([] as string[]).concat(options.quick ?? []))]
  const recent: string[] = [...new Set<string>(([] as string[]).concat(options.recent ?? []))]
  const selected: string = value || quick[0] || ""
  const custom = !quick.includes(selected)
  const attrs = merge({}, given)
  const slug = String(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
  attrs.id ??= `${slug || "emoji"}-picker`
  const id = `${attrs.id}-panel`
  const catalogUrl = options.catalog_url ?? host.catalogPath
  if (!catalogUrl)
    throw new TypeError("lc_emoji_picker needs catalog_url: or the host's catalogPath")
  const selectedName = selected ? nameOf(selected) : null

  const choices = quick.map((emoji) => (
    <label class="lc-emoji-picker-choice" data-slot="emoji-picker-choice">
      <input
        {...flat({
          type: "radio",
          name,
          value: emoji,
          checked: emoji === selected ? true : null,
          class: "lc-sr-only",
          aria: { label: nameOf(emoji) },
        })}
      />
      <span aria-hidden="true">{emoji}</span>
    </label>
  ))
  const other = (
    <input
      {...flat({
        type: "radio",
        name,
        value: custom ? selected : "",
        checked: custom ? true : null,
        hidden: true,
        data: { slot: "emoji-picker-custom" },
      })}
    />
  )
  const shown = custom && selected !== ""
  const trigger = (
    <button
      {...attributes(
        {
          type: "button",
          class: "lc-emoji-picker-choice",
          aria: {
            label: [label, custom ? selectedName : null].filter(Boolean).join(": "),
            haspopup: "dialog",
            controls: id,
            pressed: quick.length ? shown : null,
          },
          data: { slot: "picker-panel-trigger", label, default_label: "＋" },
        },
        options.trigger_attributes ?? {},
      )}
    >
      {shown ? selected : "＋"}
    </button>
  )
  const data = {
    slot: "emoji-picker",
    lc_lazy_controller: "lc-emoji-picker",
    lc_emoji_picker_auto_submit: autoSubmit ? true : null,
    lc_emoji_picker_catalog_url: catalogUrl,
    lc_emoji_picker_recent_scope: recentScope,
  }
  return (
    <div {...attributes({ class: "lc-emoji-picker", role: "group", aria: { label }, data }, attrs)}>
      {choices}
      {other}
      {trigger}
      {panel(
        id,
        label as string,
        size,
        selected,
        selectedName,
        recent,
        options.panel_attributes ?? {},
        nameOf,
      )}
    </div>
  )
}
