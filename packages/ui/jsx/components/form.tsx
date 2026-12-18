/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { type Attrs, lcClass, merge, normalizeAttributes } from "../attributes.ts"
import { viaOptions } from "../generated/html.ts"
import type { LcFormWithProps } from "../generated/types.ts"
import type { Html } from "../jsx.ts"
import { parse } from "../spec.ts"
import { formWith, toJson } from "../support.tsx"
import { t } from "../translate.ts"

/**
 * form_with's own options: the rest of the props are the form's attributes. modelErrors is the kit's: Ruby has no
 * such option, since it reads the errors from the model it is given.
 */
const FORM_WITH_OPTIONS: readonly string[] = [...viaOptions.form_with, "method", "modelErrors"]

/** The data attributes the kit's scripts act on. */
function behaviour(validate: unknown, warnUnsaved: unknown, draft: unknown, dirty: boolean): Attrs {
  const tracked = warnUnsaved || draft
  const question = typeof warnUnsaved === "string"
  return {
    lc_validate: validate ? (validate === "input" ? "input" : "") : null,
    lc_warn_unsaved: warnUnsaved
      ? question
        ? warnUnsaved
        : t("lostcoords.ui.unsaved.question")
      : null,
    lc_warn_unsaved_description: warnUnsaved ? t("lostcoords.ui.unsaved.description") : null,
    lc_warn_unsaved_accept: warnUnsaved ? t("lostcoords.ui.unsaved.accept") : null,
    lc_warn_unsaved_discard: warnUnsaved
      ? question
        ? warnUnsaved
        : t("lostcoords.ui.unsaved.discard")
      : null,
    lc_warn_unsaved_discard_accept: warnUnsaved ? t("lostcoords.ui.unsaved.discard_accept") : null,
    lc_draft: draft ? "" : null,
    lc_dirty: tracked && dirty ? "" : null,
  }
}

/**
 * A form with the kit's behaviours. Rails' form_with options are plain props here: url, method,
 * multipart and authenticityToken (the CSRF token the host's request holds). modelErrors is a model
 * with errors, which starts a form that tracks unsaved changes dirty. The fields are the children.
 */
export function LcFormWith({ children, ...props }: LcFormWithProps): Html {
  const [
    { variant, padding, gap: given, html, validate, warnUnsaved, draft, autoSubmit, optimistic },
    options,
  ] = parse("form", "LcFormWith", props)
  const card = variant === "card"
  if (typeof autoSubmit === "number" && autoSubmit < 0)
    throw new TypeError("LcFormWith: autoSubmit takes true or a nonnegative number of milliseconds")
  if (
    optimistic != null &&
    !(
      typeof optimistic === "object" &&
      Object.values(optimistic).every((value) => typeof value === "object")
    )
  )
    throw new TypeError("LcFormWith: optimistic takes { selector: { attribute: value } }")
  const gap = given ?? (card ? "inset" : null)
  const classes = [
    "lc-form",
    card ? lcClass("lc-card", padding === "md" ? null : `padding-${padding}`) : null,
    gap ? lcClass("lc-stack", gap === "content" ? null : gap) : null,
  ]
  const { url, method, multipart, authenticityToken: token, modelErrors: dirty } = options
  if (url == null) throw new TypeError("LcFormWith needs a url")
  const data = {
    slot: card ? "card" : null,
    lc_autosubmit:
      autoSubmit != null && autoSubmit !== false
        ? typeof autoSubmit === "string"
          ? autoSubmit
          : ""
        : null,
    lc_autosubmit_delay: typeof autoSubmit === "number" ? autoSubmit : null,
    lc_optimistic: optimistic == null ? null : toJson(optimistic),
    ...behaviour(validate, warnUnsaved, draft, Boolean(dirty)),
  }
  const own = normalizeAttributes(
    Object.fromEntries(
      Object.entries(options).filter(([key]) => !FORM_WITH_OPTIONS.includes(key)),
    ) as Attrs,
  )
  const attributes = merge(merge({ class: classes.filter(Boolean).join(" "), data }, html), own)
  return formWith(
    {
      url: String(url),
      method: method as string,
      multipart: Boolean(multipart),
      authenticityToken: token as string,
      ...attributes,
    },
    children,
  )
}
