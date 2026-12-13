/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { type Attrs, attributes, flat, merge, normalizeAttributes } from "../attributes.ts"
import type {
  LcThemeColorMetaTagProps,
  LcThemeScriptProps,
  LcThemeSwitcherProps,
} from "../generated/types.ts"
import { Fragment, type Html, h, raw } from "../jsx.ts"
import { parse } from "../spec.ts"
import { t } from "../translate.ts"
import type { IconName } from "./icon.tsx"
import { LcIcon } from "./icon.tsx"
import { LcIconButton } from "./icon_button.tsx"
import { LcMenu } from "./menu.tsx"
import { LcMenuCheckbox, LcMenuRadio } from "./menu_item.tsx"
import { LcToggleGroup } from "./toggle_group.tsx"
import { LcToggleGroupItem } from "./toggle_group_item.tsx"

/** What a person can choose, in the switcher's order, and the icon each shows. */
const CHOICES: Record<string, IconName> = {
  system: "computer-desktop",
  light: "sun",
  dark: "moon",
}
/** The page's own theme, which a visit brings with its <head> (LcThemeScript force). */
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
export function LcThemeScript(props: LcThemeScriptProps): Html {
  const [options, rest] = parse("theme", "LcThemeScript", props)
  const { storageKey, choice, default: fallback, force, darkReader, nonce } = options
  if (storageKey == null || String(storageKey).trim() === "")
    throw new TypeError("LcThemeScript: storageKey must not be blank")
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
    return (
      <LcMenuCheckbox
        label={name}
        icon="moon"
        variant="switch"
        checked={value === "dark"}
        {...merge(
          { data: { lc_theme_switcher: "switch", lc_theme_persist_url: persistUrl } },
          given,
        )}
      />
    )
  const { buttonAttributes, ...attrs } = normalizeAttributes(given)
  const wiring = merge(
    {
      aria: { pressed: dark },
      data: { lc_theme_switcher: "toggle", lc_theme_persist_url: persistUrl },
    },
    (buttonAttributes as Attrs | undefined) ?? {},
  )
  return (
    <LcIconButton label={name} {...attrs} buttonAttributes={wiring}>
      {["moon", "sun"].map((icon) => (
        <LcIcon name={icon as IconName} class="lc-theme-icon" data={{ lc_theme_icon: icon }} />
      ))}
    </LcIconButton>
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
  const icons = Object.entries(CHOICES).map(([choice, icon]) => (
    <LcIcon name={icon} class="lc-theme-icon" data={{ lc_theme_icon: choice }} />
  ))
  return (
    <LcMenu
      id={`${name}-menu`}
      label={label}
      trigger={raw(icons.map(String).join(""))}
      {...merge({ data: { lc_theme_switcher: "", lc_theme_persist_url: persistUrl } }, given)}
    >
      {Object.entries(CHOICES).map(([choice, icon]) => (
        <LcMenuRadio
          label={t(`lostcoords.ui.theme.${choice}`)}
          value={choice}
          checked={value === choice}
          icon={icon}
        />
      ))}
    </LcMenu>
  )
}

/**
 * A segmented toggle group of native radios: System, Light and Dark; variant: menu, toggle and switch
 * are the other shapes. The radios' name defaults to "lc-theme-1", as Rails numbers the first switcher
 * of a render: with no request to number them in, a second switcher on a page needs its own name.
 */
export function LcThemeSwitcher(props: LcThemeSwitcherProps): Html {
  const [options, given] = parse("theme", "LcThemeSwitcher", props)
  const { label, value, persistUrl, variant, iconOnly } = options
  const name = options.name ?? "lc-theme-1"
  const choice = value == null ? null : String(value)
  if (variant === "toggle" || variant === "switch")
    return toggle(label ?? null, choice, variant, persistUrl ?? null, given)
  if (String(name).trim() === "") throw new TypeError("LcThemeSwitcher: name must not be blank")
  const named = label ?? t("lostcoords.ui.theme.label")
  if (variant === "menu") return menu(named, choice, String(name), persistUrl ?? null, given)
  return (
    <LcToggleGroup
      label={named}
      name={String(name)}
      value={choice ?? undefined}
      {...merge({ data: { lc_theme_switcher: "", lc_theme_persist_url: persistUrl } }, given)}
    >
      {Object.entries(CHOICES).map(([key, icon]) => (
        <LcToggleGroupItem
          label={t(`lostcoords.ui.theme.${key}`)}
          value={key}
          icon={icon}
          iconOnly={iconOnly}
        />
      ))}
    </LcToggleGroup>
  )
}

/** In the layout's <head>: one theme-color the kit keeps on the page's background in every theme. */
export function LcThemeColorMetaTag(props: LcThemeColorMetaTagProps): Html {
  const [{ content }, rest] = parse("theme", "LcThemeColorMetaTag", props)
  return (
    <meta {...attributes({ name: "theme-color", content, data: { lc_theme_color: "" } }, rest)} />
  )
}
