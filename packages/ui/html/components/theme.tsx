/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { type Attrs, attributes, flat, merge, normalizeAttributes } from "../attributes.ts"
import type { IconName } from "../generated/icons.ts"
import type {
  ThemeColorMetaTagProps,
  ThemeScriptProps,
  ThemeSwitcherProps,
} from "../generated/types.ts"
import { Fragment, type Html, h, raw } from "../jsx.ts"
import { parse } from "../spec.ts"
import { t } from "../translate.ts"
import { lcIcon } from "./icon.tsx"
import { lcIconButton } from "./icon_button.tsx"
import { lcMenu } from "./menu.tsx"
import { lcMenuCheckbox, lcMenuRadio } from "./menu_item.tsx"
import { lcToggleGroup, lcToggleGroupItem } from "./toggle_group.tsx"

/** What a person can choose, in the switcher's order, and the icon each shows. */
const CHOICES: Record<string, IconName> = {
  system: "computer-desktop",
  light: "sun",
  dark: "moon",
}
/** The page's own theme, which a visit brings with its <head> (lc_theme_script force:). */
const FORCED = "lc-theme"

/** ERB::Util.json_escape: what a JSON string may not hold inside a <script>. */
const JSON_UNSAFE = /[&<>\u2028\u2029]/g
const jsonEscape = (json: string) =>
  json.replace(
    JSON_UNSAFE,
    (character) => `\\u${character.charCodeAt(0).toString(16).padStart(4, "0")}`,
  )

/** As short as it can read: it runs before the page paints, on every full load. */
function source(choice: string | null): string {
  return `
    (function () {
      var root = document.documentElement, data = document.currentScript.dataset, choice = ${jsonEscape(JSON.stringify(choice))},
        forced = document.head.querySelector('meta[name="${FORCED}"]');
      try { choice = choice || localStorage.getItem(data.lcThemeKey) } catch (error) {}
      if (choice !== "light" && choice !== "dark" && choice !== "system") choice = data.lcThemeDefault || "system";
      var theme = forced ? forced.content
        : "lcThemeDarkReader" in data && root.getAttribute("data-darkreader-scheme") === "dark" ? "dark"
        : choice === "system" ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : choice;
      if (root.getAttribute("data-theme") !== theme) root.setAttribute("data-theme", theme);
      if (root.getAttribute("data-lc-theme-choice") !== choice) root.setAttribute("data-lc-theme-choice", choice);
    })();
  `
    .replace(/\s+/g, " ")
    .trim()
}

/**
 * In the layout's <head>, before the stylesheet: applies the stored choice before the first paint.
 * Rails takes the request's Content Security Policy nonce with nonce: true; here the nonce is a string or none.
 */
export function lcThemeScript(props: ThemeScriptProps = {}): Html {
  const [options, rest] = parse("theme", "lc_theme_script", props)
  const {
    storage_key: storageKey,
    choice,
    default: fallback,
    force,
    dark_reader: darkReader,
    nonce,
  } = options
  if (storageKey == null || String(storageKey).trim() === "")
    throw new TypeError("storage_key: must not be blank")
  const data = {
    lc_theme_key: storageKey,
    lc_theme_default: fallback === "system" ? null : fallback,
    lc_theme_dark_reader: darkReader ? "" : null,
  }
  const script = (
    <script {...attributes({ data, nonce: typeof nonce === "string" ? nonce : null }, rest)}>
      {raw(source(choice ?? null))}
    </script>
  )
  return force ? (
    <>
      <meta name={FORCED} content={force} />
      {script}
    </>
  ) : (
    script
  )
}

/** One name, Dark theme, and its state: pressed or checked while the page is dark. */
function toggle(
  label: string | null,
  value: string | null,
  variant: string,
  persistUrl: string | null,
  given: Attrs,
): Html {
  const name = label ?? t("lostcoords.ui.theme.dark_theme")
  const dark = String(value === "dark")
  if (variant === "switch")
    return lcMenuCheckbox({
      label: name,
      icon: "moon",
      variant: "switch",
      checked: value === "dark",
      ...merge({ data: { lc_theme_switcher: "switch", lc_theme_persist_url: persistUrl } }, given),
    })
  const { button_attributes: buttonAttributes, ...attrs } = normalizeAttributes(given)
  const wiring = merge(
    {
      aria: { pressed: dark },
      data: { lc_theme_switcher: "toggle", lc_theme_persist_url: persistUrl },
    },
    (buttonAttributes as Attrs | undefined) ?? {},
  )
  return lcIconButton(
    { label: name, ...attrs, button_attributes: wiring },
    ["moon", "sun"].map((icon) =>
      lcIcon({ name: icon, class: "lc-theme-icon", data: { lc_theme_icon: icon } }),
    ),
  )
}

/** The trigger holds every choice's icon, and the stylesheet shows the one <html> names. */
function menu(
  label: string,
  value: string | null,
  name: string,
  persistUrl: string | null,
  given: Attrs,
): Html {
  const icons = Object.entries(CHOICES).map(([choice, icon]) =>
    lcIcon({ name: icon, class: "lc-theme-icon", data: { lc_theme_icon: choice } }),
  )
  return lcMenu(
    {
      id: `${name}-menu`,
      label,
      trigger: raw(icons.map(String).join("")),
      ...merge({ data: { lc_theme_switcher: "", lc_theme_persist_url: persistUrl } }, given),
    },
    () =>
      Object.entries(CHOICES).map(([choice, icon]) =>
        lcMenuRadio({
          label: t(`lostcoords.ui.theme.${choice}`),
          value: choice,
          checked: value === choice,
          icon,
        }),
      ),
  )
}

/**
 * A segmented toggle group of native radios: System, Light and Dark; variant: menu, toggle and switch
 * are the other shapes. Rails numbers the radios' name within a render when none is given; with no
 * request to number them in, name: is needed here for every variant but toggle and switch.
 */
export function lcThemeSwitcher(props: ThemeSwitcherProps = {}): Html {
  const [options, given] = parse("theme", "lc_theme_switcher", props)
  const { label, value, name, persist_url: persistUrl, variant, icon_only: iconOnly } = options
  const choice = value == null ? null : String(value)
  if (variant === "toggle" || variant === "switch")
    return toggle(label ?? null, choice, variant, persistUrl ?? null, given)
  if (name == null || String(name).trim() === "")
    throw new TypeError(
      "name: is needed: the radios' name, unique on the page, since a renderer has no request to number the switchers in",
    )
  const named = label ?? t("lostcoords.ui.theme.label")
  if (variant === "menu") return menu(named, choice, String(name), persistUrl ?? null, given)
  return lcToggleGroup(
    {
      label: named,
      name: String(name),
      value: choice,
      ...merge({ data: { lc_theme_switcher: "", lc_theme_persist_url: persistUrl } }, given),
    } as never,
    () =>
      Object.entries(CHOICES).map(([key, icon]) =>
        lcToggleGroupItem({
          label: t(`lostcoords.ui.theme.${key}`),
          value: key,
          icon,
          icon_only: iconOnly,
        } as never),
      ),
  )
}

/** In the layout's <head>: one theme-color the kit keeps on the page's background in every theme. */
export function lcThemeColorMetaTag(props: ThemeColorMetaTagProps = {}): Html {
  const [{ content }, rest] = parse("theme", "lc_theme_color_meta_tag", props)
  return (
    <meta {...attributes({ name: "theme-color", content, data: { lc_theme_color: "" } }, rest)} />
  )
}
