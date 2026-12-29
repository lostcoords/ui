/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { attributes, lcClass } from "../attributes.ts"
import type { LcLazyFrameProps } from "../generated/types.ts"
import { type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { lcLabel } from "../support.tsx"
import { t } from "../translate.ts"
import { LcButton } from "./button.tsx"
import { LcLink } from "./link.tsx"
import { LcSkeleton } from "./skeleton.tsx"

/** "15s" as the attribute takes it, from a string or a number of seconds. */
function pollInterval(poll: unknown): string | null {
  if (poll == null) return null
  if (typeof poll === "number") {
    const milliseconds = Math.round(poll * 1000)
    return milliseconds % 1000 === 0 ? `${milliseconds / 1000}s` : `${milliseconds}ms`
  }
  if (typeof poll !== "string" || !/^\d+(?:\.\d+)?(?:ms|s|m)$/.test(poll))
    throw new TypeError(
      `Invalid poll: ${JSON.stringify(poll)}. Expected a duration such as "15s", "500ms" or "2m"`,
    )
  return poll
}

/**
 * An element that loads `src` once it reaches the screen, with htmx: `hx-get` and `hx-trigger="revealed"`,
 * answered with the frame's content (Rails' `lc_lazy_frame` is a Turbo frame, whose page answers with the
 * frame). Until then it shows skeleton lines (or its children) and is aria-busy; if the request fails it
 * says so, with a button that tries again. Without JavaScript it shows a link to `src`.
 */
export function LcLazyFrame({ children, id, ...props }: LcLazyFrameProps): Html {
  const [{ src, skeleton, poll, linkLabel, linkRel, padding, errorAttributes }, rest] = parse(
    "lazy_frame",
    "LcLazyFrame",
    props,
  )
  lcLabel(id, "id")
  lcLabel(src, "src")
  lcLabel(linkLabel, "link_label")
  if (skeleton < 0) throw new TypeError("skeleton: must be 0 or more lines")

  const placeholder =
    children === undefined ? Array.from({ length: skeleton }, () => <LcSkeleton />) : children
  const frame = {
    id,
    class: lcClass("lc-lazy-frame", padding === "none" ? null : `padding-${padding}`),
    aria: { busy: true },
    data: { slot: "lazy-frame", lc_poll: pollInterval(poll) },
    "hx-get": src,
    "hx-trigger": "revealed",
    "hx-swap": "innerHTML",
  }
  return (
    <div {...attributes(frame, rest)}>
      <div data-slot="lazy-frame-placeholder">
        {placeholder}
        <span class="lc-sr-only">{t("lostcoords.ui.lazy_frame.loading")}</span>
      </div>
      <p data-slot="lazy-frame-fallback">
        <LcLink url={src} rel={linkRel}>
          {linkLabel}
        </LcLink>
      </p>
      <div {...attributes({}, errorAttributes, { data: { slot: "lazy-frame-error" } })}>
        <p
          role="alert"
          data-slot="lazy-frame-message"
          data-message={t("lostcoords.ui.lazy_frame.error")}
        />
        <LcButton
          variant="outline"
          size="sm"
          icon="arrow-path"
          data={{ lc_lazy_frame_retry: true }}
        >
          {t("lostcoords.ui.lazy_frame.retry")}
        </LcButton>
      </div>
    </div>
  )
}
