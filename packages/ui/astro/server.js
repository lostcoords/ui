import * as kit from "@lostcoords/ui/jsx"

const components = new Set()
const parts = new Map()
for (const [name, component] of Object.entries(kit)) {
  if (!/^Lc[A-Z]/.test(name) || typeof component !== "function") continue
  components.add(component)
  for (const [part, value] of Object.entries(component)) {
    if (typeof value === "function") parts.set(value, `${name}.${part}`)
  }
}

export default {
  name: "@lostcoords/ui",

  async check(component) {
    return components.has(component) || parts.has(component)
  },

  async renderToStaticMarkup(component, props, slots, metadata) {
    const name = metadata?.displayName ?? component.name
    if (metadata?.hydrate) {
      throw new TypeError(
        `${name} renders on the server. Load @lostcoords/ui/hosts/htmx in your layout.`,
      )
    }
    if (parts.has(component)) {
      throw new TypeError(
        `Call ${parts.get(component)} in the owning component's children prop or use it in JSX.`,
      )
    }
    if (Object.keys(slots).some((key) => key !== "default")) {
      throw new TypeError(
        `${name} takes a default slot. Pass the component's own options as props.`,
      )
    }
    if (slots.default != null && props.children !== undefined) {
      throw new TypeError(`${name} takes either an Astro default slot or a children prop.`)
    }
    // Astro has already escaped text and rendered any components in its slot.
    const options =
      slots.default == null ? props : { ...props, children: kit.raw(String(slots.default)) }
    return { html: component(options).toString() }
  },
}
