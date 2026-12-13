/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { attributes } from "../attributes.ts"
import type { LcToastRegionProps } from "../generated/types.ts"
import { type Child, Fragment, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { t } from "../translate.ts"
import { ICONS } from "./alert.tsx"
import { LcButton } from "./button.tsx"
import { LcToast, READING_TIME, readingTime } from "./toast.tsx"

/** The toasts it shows for a request, by kind: tone and whether it has Retry. */
const REQUEST_TOASTS: [kind: string, tone: string, retriable: boolean][] = [
  ["server", "destructive", true],
  ["network", "warning", true],
  ["timeout", "warning", true],
  ["session", "warning", true],
  ["unavailable", "warning", true],
  ["throttled_wait", "warning", true],
  ["throttled", "warning", false],
  ["too_large", "warning", false],
  ["offline", "warning", false],
  ["reverted", "warning", false],
]

const dasherize = (value: unknown) => String(value).replaceAll("_", "-")

/** On every page, so it holds a toast for each tone, which the `lc:toast` event shows one cloned from; with requests, each tone's toast also has Retry and a line for each kind of failure of that tone. */
function toastBases(requests: boolean): Html {
  const toasts = Object.keys(ICONS).map((tone) => {
    const kinds = requests ? REQUEST_TOASTS.filter(([, kindTone]) => kindTone === tone) : []
    return (
      <LcToast tone={tone as never} timeout={0} data={{ lc_toast_base: tone }}>
        {kinds.length === 0
          ? "…"
          : [
              <LcToast.Action>
                <LcButton variant="secondary" size="sm" data={{ lc_request_retry: "" }}>
                  {t("lostcoords.ui.request.retry")}
                </LcButton>
              </LcToast.Action>,
              ...kinds.map(([kind, , retriable]) => {
                const message = t(`lostcoords.ui.request.${kind}`)
                // One with Retry, or about being offline, stays; the rest are read and go.
                const timeout = retriable || kind === "offline" ? 0 : readingTime(message)
                const extra =
                  kind === "session"
                    ? {
                        lc_request_draft: t("lostcoords.ui.request.session_draft"),
                        lc_request_action: t("lostcoords.ui.request.reload"),
                      }
                    : {}
                return (
                  <span
                    {...attributes({
                      data: {
                        lc_request_toast: kind,
                        lc_toast_timeout: timeout,
                        lc_request_retriable: retriable ? "" : null,
                        ...extra,
                      },
                    })}
                  >
                    {message}
                  </span>
                )
              }),
            ]}
      </LcToast>
    )
  })
  const { base, perCharacter, min, max } = READING_TIME
  return (
    <template
      {...attributes({
        data: {
          lc_toast_bases: "",
          lc_request_toasts: requests ? "" : null,
          lc_toast_reading: [base, perCharacter, min, max].join(" "),
          lc_request_ready: requests ? t("lostcoords.ui.request.ready") : null,
        },
      })}
    >
      {toasts}
    </template>
  )
}

/** The fixed edge that holds toasts. Render it once in the layout and append toasts to it; it shows in the top layer and announces each toast to screen readers. */
export function LcToastRegion({ children, ...props }: LcToastRegionProps): Html {
  const [{ placement, mobilePlacement, variant, stack, requests }, rest] = parse(
    "toast_region",
    "LcToastRegion",
    props,
  )
  const data = {
    slot: "toast-region",
    controller: "lc-toast-region",
    placement: dasherize(placement),
    mobile_placement: mobilePlacement ? dasherize(mobilePlacement) : null,
    variant: variant === "inverted" ? variant : null,
    stack: stack ? "" : null,
  }
  return (
    <div {...attributes({ class: "lc-toast-region", data }, rest, { popover: "manual" })}>
      {[toastBases(Boolean(requests)), children]}
    </div>
  )
}
