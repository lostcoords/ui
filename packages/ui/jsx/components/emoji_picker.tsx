/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { type Attrs, attributes, flat, merge } from "../attributes.ts"
import type { LcEmojiPickerProps } from "../generated/types.ts"
import { type Host, hostOf } from "../host.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { lcLabel } from "../support.tsx"
import { t } from "../translate.ts"
import { LcButton } from "./button.tsx"
import { LcInput } from "./input.tsx"
import { LcMenu } from "./menu.tsx"
import { LcMenuRadio } from "./menu_item.tsx"
import { LcPickerPanel } from "./picker_panel.tsx"
import { LcSpinner } from "./spinner.tsx"
import { LcToggleGroup } from "./toggle_group.tsx"
import { LcToggleGroupItem } from "./toggle_group_item.tsx"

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
  return (
    <LcPickerPanel {...panelAttributes} id={id} label={label} size={size as never}>
      <LcPickerPanel.Search>
        <LcInput
          type="search"
          variant="filled"
          icon="magnifying-glass"
          autocomplete="off"
          autocapitalize="off"
          spellcheck={false}
          enterkeyhint="search"
          placeholder={text("search_placeholder")}
          aria-label={text("search_label")}
          class="lc-emoji-picker-search"
          inputAttributes={{ data: { slot: "picker-panel-search-input" } }}
        />
        <LcMenu
          id={`${id}-tones`}
          label={text("skin_tone")}
          trigger={<span data-slot="emoji-picker-tone-glyph">✋</span>}
          triggerAttributes={{ class: "lc-emoji-picker-tones" }}
        >
          {TONE_NAMES.map((tone, index) => (
            <LcMenuRadio
              label={text(`skin_tones.${tone}`)}
              checked={index === 0}
              value={index}
              leading={`✋${TONE_MODIFIERS[index]}`}
            />
          ))}
        </LcMenu>
      </LcPickerPanel.Search>
      <LcPickerPanel.Tabs>
        <LcToggleGroup label={text("categories_nav")} as="nav" scroll>
          <LcToggleGroupItem
            label="🕘"
            href="#"
            hidden={recent.length === 0}
            aria-label={text("recently_used")}
            data-target-section="recent"
          />
          {CATEGORIES.map(([key, icon]) => (
            <LcToggleGroupItem
              label={icon}
              href="#"
              aria-label={text(`categories.${key}`)}
              data-target-section={key}
            />
          ))}
        </LcToggleGroup>
      </LcPickerPanel.Tabs>
      <LcPickerPanel.Body>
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
        </div>
        <div hidden="hidden" data-slot="picker-panel-loading">
          <LcSpinner label={text("loading")} />
        </div>
        <p hidden="hidden" data-slot="picker-panel-error">
          {text("load_error")}{" "}
          <LcButton variant="secondary" size="sm">
            {text("retry")}
          </LcButton>
        </p>
        <p hidden="hidden" data-slot="picker-panel-empty">
          {text("no_results")}
        </p>
        <p
          class="lc-sr-only"
          role="status"
          data-slot="picker-panel-status"
          data-template={text("results", { count: "%{count}" })}
        />
      </LcPickerPanel.Body>
      <LcPickerPanel.Footer class="lc-emoji-picker-preview">
        <span data-slot="emoji-picker-preview-emoji">{selected}</span>
        <span data-slot="emoji-picker-preview-name">{selectedName}</span>
      </LcPickerPanel.Footer>
    </LcPickerPanel>
  )
}

/**
 * An emoji as a form value: the quick choices, then a button that opens every emoji in a picker panel.
 * host holds what the server reads from its catalog: the names of emoji and where the catalog is served.
 */
export function LcEmojiPicker({ host: passed, ...props }: LcEmojiPickerProps): Html {
  const host = hostOf(passed)
  const [options, given] = parse("emoji_picker", "LcEmojiPicker", props)
  const { name, label, value, recentScope, autoSubmit, size } = options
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
  const catalogUrl = options.catalogUrl ?? host.catalogPath
  if (!catalogUrl) throw new TypeError("LcEmojiPicker needs catalogUrl or the host's catalogPath")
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
        ...(quick.length
          ? { class: "lc-sr-only", aria: { label: custom ? selectedName : label } }
          : { hidden: true }),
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
        options.triggerAttributes ?? {},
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
        options.panelAttributes ?? {},
        nameOf,
      )}
    </div>
  )
}
