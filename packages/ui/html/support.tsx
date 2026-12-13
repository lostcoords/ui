/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
// What the components share, as the Ruby helpers' private methods and Rails' own helpers are:
// link_to, button_to, the size and transition-name styles, and the label check.
import { type Attrs, flat, merge } from "./attributes.ts"
import { type Child, Html, h } from "./jsx.ts"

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
 * what Rails makes of them. The CSRF token is the host's to add (authenticity_token: writes one).
 */
export function formButton(content: Child, url: string, options: Attrs = {}): Html {
  const {
    form,
    method,
    params,
    authenticity_token: token,
    form_class: formClass,
    ...attributes
  } = options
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
      `Invalid transition_name: ${JSON.stringify(name)}. Expected a CSS identifier, such as "site-nav"`,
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
    ? child.value.trim() !== ""
    : !(typeof child === "string" && child.trim() === ""))

/** What a helper's block gives: content as it is, or a block called with the builder the helper yields. */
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
 * post, and with authenticity_token: the CSRF token, which the host's request holds.
 */
export function formWith(
  options: {
    url: string
    method?: string
    multipart?: boolean
    authenticity_token?: string
  } & Attrs,
  content?: Child,
): Html {
  const { url, method, multipart, authenticity_token: token, ...attributes } = options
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
