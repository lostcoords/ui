/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { type Attrs, lcClass, merge } from "../attributes.ts"
import type { FormWithProps } from "../generated/types.ts"
import type { Child, Html } from "../jsx.ts"
import { parse } from "../spec.ts"
import { formWith, toJson } from "../support.tsx"
import { t } from "../translate.ts"

const FORM_ATTRIBUTES = ["class", "data", "aria", "id", "style"]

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
 * A form with the kit's behaviours. Rails' form_with options are plain keywords here: url:, method:,
 * multipart: and authenticity_token: (the CSRF token the host's request holds). model_errors: true
 * is a model with errors, which starts a form that tracks unsaved changes dirty. The fields are the
 * content: Rails' form builder has no counterpart, so each is a function with its name and value.
 */
export function lcFormWith(props: FormWithProps, content?: Child): Html {
  const [
    {
      variant,
      padding,
      gap: given,
      html,
      validate,
      warn_unsaved: warnUnsaved,
      draft,
      auto_submit: autoSubmit,
      optimistic,
    },
    options,
  ] = parse("form", "lc_form_with", props)
  const card = variant === "card"
  if (typeof autoSubmit === "number" && autoSubmit < 0)
    throw new TypeError("auto_submit: takes true or a nonnegative number of milliseconds")
  if (
    optimistic != null &&
    !(
      typeof optimistic === "object" &&
      Object.values(optimistic).every((value) => typeof value === "object")
    )
  )
    throw new TypeError("optimistic: takes { selector => { attribute => value } }")
  const gap = given ?? (card ? "inset" : null)
  const classes = [
    "lc-form",
    card ? lcClass("lc-card", padding === "md" ? null : `padding-${padding}`) : null,
    gap ? lcClass("lc-stack", gap === "content" ? null : gap) : null,
  ]
  const { url, method, multipart, authenticity_token: token, model_errors: dirty } = options
  const data = {
    slot: card ? "card" : null,
    lc_autosubmit: autoSubmit ? (typeof autoSubmit === "string" ? autoSubmit : "") : null,
    lc_autosubmit_delay: typeof autoSubmit === "number" ? autoSubmit : null,
    lc_optimistic: optimistic == null ? null : toJson(optimistic),
    ...behaviour(validate, warnUnsaved, draft, Boolean(dirty)),
  }
  const own = Object.fromEntries(
    Object.entries(options).filter(([key]) => FORM_ATTRIBUTES.includes(key)),
  )
  const attributes = merge(merge({ class: classes.filter(Boolean).join(" "), data }, html), own)
  return formWith(
    {
      url: String(url),
      method: method as string,
      multipart: Boolean(multipart),
      authenticity_token: token as string,
      ...attributes,
    },
    content,
  )
}
