/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
// What the components share, as the Ruby helpers' private methods and Rails' own helpers are:
// link_to, button_to, the size and transition-name styles, and the label check.
import { type Attrs, flat, merge } from "./attributes.ts"
import { type Child, Html, h, orphans, pending, render, SAFE } from "./jsx.ts"

export type { Attrs }

/** Rails' link_to: an <a> to url with the attributes given. */
export function linkTo(content: Child, url: string, attributes: Attrs = {}): Html {
  return <a {...flat(merge({ href: url }, attributes))}>{content}</a>
}

/** Rails' to_form_params: a list becomes name[] fields and a hash name[key] ones. */
function paramFields(params: Attrs, prefix?: string): [string, unknown][] {
  return Object.entries(params).flatMap(([key, value]) => {
    const name = prefix ? `${prefix}[${key}]` : key
    if (Array.isArray(value)) return value.map((item): [string, unknown] => [`${name}[]`, item])
    if (value !== null && typeof value === "object") return paramFields(value as Attrs, name)
    return [[name, value]] as [string, unknown][]
  })
}

/**
 * Rails' button_to: a form with one button. `form` holds the form's attributes, `method` and `params`
 * what Rails makes of them. The CSRF token is the host's to add (authenticityToken writes one).
 */
export function formButton(content: Child, url: string, options: Attrs = {}): Html {
  const { form, method, params, authenticityToken: token, formClass, ...attributes } = options
  const verb = String(method ?? "post").toLowerCase()
  const hidden = (name: string, value: unknown, autocomplete?: string) => (
    <input {...flat({ type: "hidden", name, value: String(value), autocomplete })} />
  )
  const formAttributes = { class: formClass ?? "button_to", ...((form ?? {}) as Attrs) }
  return (
    <form {...flat({ ...formAttributes, action: url, method: verb === "get" ? "get" : "post" })}>
      {verb !== "get" && verb !== "post" ? hidden("_method", verb) : null}
      <button {...flat(merge({ type: "submit" }, attributes))}>{content}</button>
      {typeof token === "string" ? hidden("authenticity_token", token, "off") : null}
      {paramFields((params ?? {}) as Attrs).map(([name, value]) => hidden(name, value))}
    </form>
  )
}

/** A size the component's parse allowed: a name, or any step of the spacing scale. Returns [modifier, style]; one of the two is null. */
export function lcSize(variable: string, size: unknown): [string | null, string | null] {
  if (typeof size !== "number") return [size == null ? null : String(size), null]
  if (!(size > 0)) throw new TypeError(`Invalid size: ${size}. A spacing step is positive`)
  return [null, `${variable}: calc(var(--spacing) * ${size})`]
}

/** The style that names floating chrome for a view transition. */
export function lcTransitionName(name: unknown): Attrs | null {
  if (name == null) return null
  if (!/^[a-z_][\w-]*$/i.test(String(name)) || name === "none")
    throw new TypeError(
      `Invalid transitionName: ${JSON.stringify(name)}. Expected a CSS identifier, such as "site-nav"`,
    )
  return { style: `--_lc-transition-name: ${name}` }
}

/** Raises unless value has something in it. */
export function lcLabel(value: unknown, name: string): void {
  if (value == null || value === false || (typeof value === "string" && value.trim() === ""))
    throw new TypeError(`${name} must not be blank`)
}

/** Whether a child has anything to show: text, or Html with something in it. */
export const present = (child: Child): boolean =>
  child != null &&
  child !== false &&
  (child instanceof Html
    ? (child as unknown as { [SAFE]: string })[SAFE].trim() !== ""
    : !(typeof child === "string" && child.trim() === ""))

type Tagged = { owner: string; name: string; props: Record<string, unknown> }
const tagged = new WeakMap<Html, Tagged>()
let counter = 0
const frames: { owner: string; builder: Parts }[][] = []

/**
 * A part of a component, written `<LcAlert.Actions>` and set on the component as a static member. JSX
 * evaluates a part before its parent, so it returns a tagged value: the parent reads its children with
 * collect, which hands each part to the parent's own builder in the order they were written. A part
 * that nothing collected fails when it is rendered.
 */
export function part<Props extends object>(owner: string, name: string): (props: Props) => Html {
  return (props) => {
    const marker = new Html("")
    const token = `<!--lc-part:${++counter}-->`
    orphans.set(marker, { token, message: `${owner}.${name} goes inside ${owner}` })
    pending.set(token, marker)
    tagged.set(marker, { owner, name, props: props as Record<string, unknown> })
    return marker
  }
}

type Parts = Record<string, (props: never) => Html>

/**
 * What a component's children are: its parts, each rendered by the builder method of its name (the part's
 * own children first, so a part inside a part counts too), and everything else as written. `all` is
 * both in the order they were written.
 */
export function collect(
  children: Child,
  owner: string,
  builder: Parts,
): { content: Child[]; parts: Html[]; all: Child[] } {
  frames.at(-1)?.push({ owner, builder })
  const content: Child[] = []
  const parts: Html[] = []
  const all: Child[] = []
  const walk = (child: Child): void => {
    if (Array.isArray(child)) return void child.forEach(walk)
    const tag = child instanceof Html ? tagged.get(child) : undefined
    if (tag && tag.owner === owner) {
      pending.delete(orphans.get(child as Html)?.token ?? "")
      const method = builder[tag.name]
      if (!method) throw new TypeError(`${owner} has no ${tag.name} part`)
      const inner = tag.props.children as Child
      const html = (method as (props: unknown) => Html)({
        ...tag.props,
        ...(inner === undefined ? {} : { children: collect(inner, owner, builder).all }),
      })
      parts.push(html)
      all.push(html)
    } else {
      content.push(child)
      all.push(child)
    }
  }
  walk(children)
  return { content, parts, all }
}

/** A field's children are a function of the attributes that wire a control to it (the one render prop left): called with them. */
export function captureContent<Builder>(
  content: Child | ((builder: Builder) => Child),
  builder: Builder,
): Child {
  return typeof content === "function" ? content(builder) : content
}

/** Rails' sanitize_to_id: the id a form tag helper gives a field named "user[avatar]". */
export const sanitizeToId = (name: string): string =>
  name.replaceAll("]", "").replace(/[^-a-zA-Z0-9:.]/g, "_")

/** Rails' text_field_tag with a type: an <input> named and identified by name, the attributes given winning. */
function inputTag(type: string, name: string, attributes: Attrs): Html {
  return <input {...flat(merge({ type, name, id: sanitizeToId(name) }, attributes))} />
}

/** Rails' file_field_tag. */
export const fileFieldTag = (name: string, attributes: Attrs = {}): Html =>
  inputTag("file", name, attributes)

/** Rails' hidden_field_tag: an <input type="hidden">. */
export const hiddenFieldTag = (name: string, value: unknown, attributes: Attrs = {}): Html =>
  inputTag("hidden", name, { value: value == null ? null : String(value), ...attributes })

/** Rails' check_box_tag. */
export const checkBoxTag = (
  name: string,
  value = "1",
  checked = false,
  attributes: Attrs = {},
): Html => inputTag("checkbox", name, { value, checked: checked || null, ...attributes })

/**
 * Rails' form_with(url:, method:) around content: the verb as a hidden _method unless it is get or
 * post, and with authenticityToken the CSRF token, which the host's request holds.
 */
export function formWith(
  options: {
    url: string
    method?: string
    multipart?: boolean
    authenticityToken?: string
  } & Attrs,
  content?: Child,
): Html {
  const { url, method, multipart, authenticityToken: token, ...attributes } = options
  const verb = String(method ?? "post").toLowerCase()
  return (
    <form
      {...flat(
        merge(
          {
            "accept-charset": "UTF-8",
            action: url,
            method: verb === "get" ? "get" : "post",
            enctype: multipart ? "multipart/form-data" : null,
          },
          attributes,
        ),
      )}
    >
      {verb !== "get" && verb !== "post" ? (
        <input type="hidden" name="_method" value={verb} />
      ) : null}
      {token ? <input type="hidden" name="authenticity_token" value={token} /> : null}
      {content}
    </form>
  )
}

/** Rails' parameterize. */
export const parameterize = (text: string): string =>
  text
    .normalize("NFKD")
    .replace(/\P{ASCII}/gu, "")
    .replace(/[^a-z0-9\-_]+/gi, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase()

/** Rails' to_json: JSON with the characters that could close a tag or a string written as \\u escapes. */
export const toJson = (value: unknown): string =>
  JSON.stringify(value).replace(
    /[<>&\u2028\u2029]/g,
    (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, "0")}`,
  )

/**
 * A component that collects parts. A part written inside an element (`<tr><LcTable.Sort /></tr>`) or inside
 * another component's children is a token in the output, since the element renders it before its parent
 * can; the component's own parts replace their tokens in what it returns, in the order they appear.
 */
export function scoped<Props>(component: (props: Props) => Html): (props: Props) => Html {
  return (props) => {
    const frame: { owner: string; builder: Parts }[] = []
    frames.push(frame)
    try {
      let html = component(props)
      let value = html.value
      for (let again = true; again; ) {
        again = false
        value = value.replace(/<!--lc-part:\d+-->/g, (token) => {
          const marker = pending.get(token)
          const tag = marker && tagged.get(marker)
          const entry = tag && frame.find((each) => each.owner === tag.owner)
          if (!(tag && entry)) return token
          pending.delete(token)
          again = true
          const inner = tag.props.children as Child
          const method = entry.builder[tag.name] as ((props: unknown) => Html) | undefined
          if (!method) throw new TypeError(`${tag.owner} has no ${tag.name} part`)
          return render(
            method({
              ...tag.props,
              ...(inner === undefined
                ? {}
                : { children: collect(inner, tag.owner, entry.builder).all }),
            }),
          )
        })
      }
      html = new Html(value)
      return html
    } finally {
      frames.pop()
    }
  }
}
