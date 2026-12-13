/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { type Attrs, flat, lcClass, merge, normalizeAttributes } from "../attributes.ts"
import type { MenuCheckboxProps, MenuOptionProps, MenuRadioProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { formButton, linkTo } from "../support.tsx"
import { lcIcon } from "./icon.tsx"
import { lcKbd } from "./kbd.tsx"

const MODIFIERS: Record<string, string> = {
  ctrl: "Control",
  alt: "Alt",
  option: "Alt",
  meta: "Meta",
  shift: "Shift",
}
const KEYS: Record<string, string> = {
  esc: "Escape",
  escape: "Escape",
  enter: "Enter",
  return: "Enter",
  tab: "Tab",
  space: "Space",
  backspace: "Backspace",
  delete: "Delete",
  home: "Home",
  end: "End",
  pageup: "PageUp",
  pagedown: "PageDown",
  up: "ArrowUp",
  down: "ArrowDown",
  left: "ArrowLeft",
  right: "ArrowRight",
}

/** "mod+shift+d" as aria-keyshortcuts spells it, "Control+Shift+D Meta+Shift+D": mod is the command key on Apple platforms and Ctrl elsewhere, and the server doesn't know which, so it says both. */
function keyshortcuts(shortcut: string): string {
  const parts = shortcut.split(/\+(?!$)/).map((part) => part.trim())
  const key = parts.pop() ?? ""
  const held = parts.map((name) => name.toLowerCase())
  const unknown = held.filter((name) => !(name in MODIFIERS) && name !== "mod")
  if (key === "" || unknown.length)
    throw new TypeError(
      `shortcut: ${JSON.stringify(shortcut)} has no key, or a modifier the kit doesn't know (${unknown.join(", ")})`,
    )
  const named = KEYS[key.toLowerCase()] ?? (key.length === 1 ? key.toUpperCase() : key)
  const variants: (string | null)[] = held.includes("mod") ? ["Control", "Meta"] : [null]
  return variants
    .map((mod) => {
      const names = [
        ...held.filter((name) => name !== "mod").map((name) => MODIFIERS[name] as string),
        ...(mod ? [mod] : []),
      ]
      return [
        ...["Control", "Alt", "Meta", "Shift"].filter((name) => names.includes(name)),
        named,
      ].join("+")
    })
    .join(" ")
}

type Item = {
  role: string
  label?: Child
  content?: Child
  href?: string | null
  tone: string
  icon?: unknown
  leading?: Child
  hint?: Child
  method?: string | null
  params?: Attrs
  formAttributes?: Attrs
  state: Attrs
  attributes: Attrs
  trailing?: Child
}

/** Items leave the Tab order: the menu is one Tab stop, and the arrow keys move inside it. */
function item(options: Item): Html {
  const { role, href, tone, method, state } = options
  if (options.icon && options.leading) throw new TypeError("Pass icon: or leading:, not both")
  if (method && !href) throw new TypeError("method: needs an href:")
  const normalized = normalizeAttributes(options.attributes)
  const { disabled, ...attributes } = normalized
  if (disabled && href && !method)
    throw new TypeError("Links cannot be disabled; use a menu button instead")
  const leading = options.icon ? lcIcon({ name: options.icon as string }) : options.leading
  const text = options.content ?? options.label
  const body = [
    leading ? (
      <span aria-hidden="true" data-slot="menu-item-leading">
        {leading}
      </span>
    ) : null,
    <span data-slot="menu-item-label">
      <span>{text}</span>
      {options.hint ? <span data-slot="menu-item-hint">{options.hint}</span> : null}
    </span>,
    role === "menuitem"
      ? null
      : lcIcon({ name: "check", variant: "mini", data: { slot: "menu-item-check" } }),
    options.trailing,
  ]
  const defaults = {
    class: lcClass("lc-menu-item", tone === "default" ? null : tone),
    role,
    tabindex: -1,
    aria: { disabled: disabled ? true : null },
    data: { slot: "menu-item" },
  }
  const merged = merge(merge(defaults, state), attributes)
  if (method)
    return formButton(body, href as string, {
      ...merged,
      method,
      params: options.params,
      form: merge({ class: "lc-button-form" }, options.formAttributes ?? {}),
    })
  if (href) return linkTo(body, href, merged)
  return <button {...flat(merge({ type: "button" }, merged))}>{body}</button>
}

type Content = Child | (() => Child)
const block = (content?: Content): Child => (typeof content === "function" ? content() : content)

/** An action in a menu: a link with href:, a button without, or a form's button with method:. */
export function lcMenuOption(props: MenuOptionProps, content?: Content): Html {
  const { label, ...given } = props as MenuOptionProps & { label?: Child }
  const [options, attributes] = parse("menu_item", "lc_menu_option", given)
  const { href, tone, current, icon, leading, hint, shortcut, method, params, form_attributes } =
    options
  if (current && (!href || method))
    throw new TypeError("current: marks a link; give the option an href:")
  const shortcutKeys = shortcut == null ? "" : String(shortcut)
  const state = {
    aria: {
      current: current ? "page" : null,
      keyshortcuts: shortcutKeys ? keyshortcuts(shortcutKeys) : null,
    },
    data: { action: "click->lc-menu#close" },
  }
  const trailing = shortcutKeys
    ? lcKbd({ keys: shortcutKeys, aria: { hidden: true }, data: { slot: "menu-item-shortcut" } })
    : null
  return item({
    role: "menuitem",
    label,
    content: block(content),
    href,
    tone,
    icon,
    leading,
    hint,
    method,
    params,
    formAttributes: form_attributes,
    state,
    attributes,
    trailing,
  })
}

/** One choice of a set, with a check while it is chosen. */
export function lcMenuRadio(props: MenuRadioProps, content?: Content): Html {
  const { label, ...given } = props as MenuRadioProps & { label?: Child }
  const [options, attributes] = parse("menu_item", "lc_menu_radio", given)
  const { checked, value, href, tone, icon, leading, hint, method, params, form_attributes } =
    options
  const action = href || method ? "click->lc-menu#close" : "click->lc-menu#choose"
  const state = {
    value: href ? null : value,
    aria: { checked },
    data: { action },
  }
  return item({
    role: "menuitemradio",
    label,
    content: block(content),
    href,
    tone,
    icon,
    leading,
    hint,
    method,
    params,
    formAttributes: form_attributes,
    state,
    attributes,
  })
}

/** A setting that flips on click and leaves the menu open. variant: switch draws it as a settings row. */
export function lcMenuCheckbox(props: MenuCheckboxProps, content?: Content): Html {
  const { label, ...given } = props as MenuCheckboxProps & { label?: Child }
  const [options, attributes] = parse("menu_item", "lc_menu_checkbox", given)
  const { checked, tone, icon, leading, hint, variant } = options
  const state = {
    class: variant === "switch" ? "lc-menu-item--switch" : null,
    aria: { checked },
    data: { action: "click->lc-menu#check" },
  }
  return item({
    role: "menuitemcheckbox",
    label,
    content: block(content),
    tone,
    icon,
    leading,
    hint,
    state,
    attributes,
  })
}
