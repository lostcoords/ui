// What the installed kit renders and takes, as the TSX check judges by it: ViewCheck::Kit's lookups over
// generated/kit.ts (the contract, the components' classes and looks, the theme) and the core's specs.
import { existsSync } from "node:fs"
import { specs } from "../jsx/generated/specs.ts"
import { kit as data } from "./generated/kit.ts"

type Component = {
  name: string
  helpers: readonly string[]
  classes: readonly string[]
  slots: readonly string[]
  controllers: readonly string[]
  looks: readonly string[]
}
type Taker = (typeof specs)[string]["takers"][string]

const list = (names: readonly string[]) => new Set<string>(names)
export const contract = Object.fromEntries(
  Object.entries(data.contract).map(([kind, names]) => [kind, list(names)]),
) as Record<keyof typeof data.contract, Set<string>>
const rendered = list(data.rendered)
/** The components the TypeScript core renders: a class or a tag of one that has no module here is left to the app. */
const ported = (name: string) =>
  existsSync(new URL(`../jsx/components/${name}.tsx`, import.meta.url))
const components: Component[] = Object.entries(data.components)
  .filter(([name]) => ported(name))
  .map(([name, component]) => ({ name, ...component }))
export const phoneWidth: number = data.phoneWidth
export const themeTokens: ReadonlyMap<string, ReadonlySet<string>> = new Map(
  Object.entries(data.theme).map(([name, values]) => [name, list(values)]),
)
const bareControls = list(data.bareControls)
const autocompleteDefaults = list(data.autocompleteDefaults)

/** The controllers a breaking release removed, with what does their work now. */
export const REMOVED_CONTROLLERS: Record<string, string> = {
  "lc-dialog":
    'render <LcDialog>, <LcSheet> or <LcPickerPanel>, which data-lc-dialog-open="<id>" on any element opens and data-lc-dialog-close in it closes (the lc-dialog controller was removed in 0.24.0)',
  "lc-menu":
    "mark the element data-lc-menu, which the kit runs from the document, and reach the menu with panelFor(element) from @lostcoords/ui/hosts/htmx's helpers (the lc-menu controller was removed in 0.24.0)",
  "lc-popover":
    "mark the element data-lc-popover, which the kit runs from the document, and reach the popover with panelFor(element) (the lc-popover controller was removed in 0.24.0)",
}
/** What stands where a menu or popover action was, which an app's markup may still write. */
export const PANEL_ACTIONS: Record<string, (identifier: string) => string> = {
  close: (identifier) => `close it with data-${identifier}-close on the element`,
  toggleFromRow: () => "mark the row data-lc-popover-row",
  toggle: () =>
    "give the button aria-controls naming the panel, or the attributes lcMenuTriggerAttributes and lcPopoverTriggerAttributes write",
}

export const DISPLAY =
  /^(?:block|inline|inline-block|flex|inline-flex|grid|inline-grid|contents|table|flow-root|list-item)$/

export const isController = (identifier: string) =>
  contract.controllers.has(identifier) || identifier in REMOVED_CONTROLLERS
export const isRendered = (name: string) => rendered.has(name) && owner(name) !== undefined
export const styles = (component: Component | undefined, family: string) =>
  !component || component.looks.includes(family)

const camel = (helper: string) =>
  helper.replace(/_(\w)/g, (_, letter: string) => letter.toUpperCase())
/** lc_button_link_to is LcButtonLinkTo, and its tag is <LcButtonLinkTo>. */
export const tagOf = (helper: string) => camel(`_${helper}`)
const helperOf = (tag: string) => tag.replace(/(?<=.)([A-Z])/g, "_$1").toLowerCase()

/** The helper a JSX tag renders: <LcButtonLinkTo> is lc_button_link_to, or undefined for a tag the kit has none of. */
export function helperForTag(tag: string): string | undefined {
  const helper = helperOf(tag)
  return /^Lc[A-Z]/.test(tag) && componentOf(helper) ? helper : undefined
}

export const componentOf = (helper: string): Component | undefined =>
  components.find((component) => component.helpers.includes(helper))
const snake = (name: string) => name.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)
/** A helper's taker from the core's specs, which speak TSX (LcButton, iconPosition); the check speaks the helper's (lc_button, icon_position). */
export const taker = (helper: string): Taker | undefined => {
  const found = Object.values(specs)
    .map((spec) => spec.takers[tagOf(helper)])
    .find(Boolean)
  return (
    found && {
      ...found,
      options: found.options.map((option) => ({ ...option, name: snake(option.name) })),
    }
  )
}
export const optionNames = (helper: string): string[] =>
  taker(helper)?.options.map((option) => option.name) ?? []

/** The helpers that render a bare form control: they take a name and no label, so the app labels it. */
export const isBareControl = (helper: string) => bareControls.has(helper)
export const hasAutocompleteDefault = (type: string) => autocompleteDefaults.has(type)

export function helpersOf(component: Component | undefined): string {
  if (!component) return "its component"
  const tags = component.helpers.map((helper) => `<${tagOf(helper)}>`)
  return tags.length > 1
    ? `${tags.slice(0, -1).join(", ")} or ${tags.at(-1)}`
    : (tags[0] ?? "its component")
}

export const owner = (name: string): Component | undefined =>
  components.find((component) => component.classes.includes(name)) ??
  components.find((component) => component.classes.includes(name.split("--")[0] as string))

export const componentWithController = (identifier: string) =>
  components.find((component) => component.controllers.includes(identifier))

/** Whether a selector names a kit class (not a utility), a kit slot or a data-lc-* attribute. */
export function namesPart(selector: string): boolean {
  return (
    [...selector.matchAll(/\.(lc-[\w-]+)/g)].some(([, name]) =>
      contract.classes.has(name as string),
    ) ||
    [...selector.matchAll(/\[data-slot[~|^$*]?=["']?([\w-]+)/g)].some(([, slot]) =>
      contract.slots.has(slot as string),
    ) ||
    /\[data-lc-/.test(selector)
  )
}

/** What to pass instead of a kit class on a kit component: the option that renders the modifier, or the component. */
export function optionFor(
  name: string,
  component: Component | undefined,
  helper: string | undefined,
): string {
  const modifier = name.split("--", 2)[1]
  const owning = owner(name)
  if (modifier && owning && owning === component && helper) {
    const wanted = modifier.replaceAll("-", "_")
    const option = (taker(helper)?.options ?? []).find((candidate) => {
      const values = (candidate.values ?? []) as unknown[]
      return (
        values.includes(wanted) ||
        values.includes(modifier) ||
        (candidate.flag === true && candidate.name === wanted)
      )
    })
    if (option) return option.flag ? `pass ${option.name}` : `pass ${option.name}="${wanted}"`
    return `ask the kit for an option; <${tagOf(helper)}> renders it itself`
  }
  return `render it with ${helpersOf(owning)}`
}

/** The options a helper declares among names, with their values: `size ("sm", "md", "lg")`. */
export function optionsOf(helper: string | undefined, names: readonly string[]): string[] {
  if (!helper) return []
  const declared = taker(helper)?.options ?? []
  return names.flatMap((name) => {
    const option = declared.find((candidate) => candidate.name === name)
    if (!option) return []
    const values = (option.values ?? []).filter((value) => typeof value === "string")
    return [values.length ? `${name} (${values.join(", ")})` : name]
  })
}

const CONTROLS = ["input", "select", "textarea"]
const WRAPPING = ["icon", "leading", "trailing", "format"]
/** The tag of the wrapper a helper's data attributes land on instead of its control, or undefined. */
export function wrapper(helper: string, given: readonly string[]): string | undefined {
  const spec = taker(helper)
  if (!spec?.options.some((option) => option.name === "input_attributes")) return undefined
  const tags = spec.element?.tags
  const controls = tags?.filter((tag) => CONTROLS.includes(tag))
  if (!tags || !controls?.length) return undefined
  return (
    tags.find((tag) => !CONTROLS.includes(tag)) ??
    (WRAPPING.some((name) => given.includes(name) && optionNames(helper).includes(name))
      ? "span"
      : undefined)
  )
}

/** The Stimulus targets and actions in a control's data attributes, which bind to the wrapper that holds them. */
export function wrappedData(keys: readonly string[]): string[] {
  const names = keys.map((key) => key.replace(/^data-/, "").replaceAll("-", "_"))
  return names.filter(
    (name) =>
      (name !== "action" || !names.includes("controller")) &&
      (name === "action" || name.endsWith("_target")),
  )
}

/** Whether a helper takes a label (an option or its positional argument), so what it holds is labelled by it. */
export const takesLabel = (helper: string) =>
  optionNames(helper).includes("label") || (taker(helper)?.arguments ?? []).includes("label")
