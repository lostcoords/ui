/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { type Attrs, attributes, lcClass } from "../attributes.ts"
import type { LcSnapSheetBodyProps, LcSnapSheetProps } from "../generated/types.ts"
import { type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { collect, part, scoped } from "../support.tsx"
import { t } from "../translate.ts"

const DEFAULT_RESTS = ["peek", "half", "full"]

/** What LcSnapSheet collects: the Body is the part that scrolls once the sheet is open fully. */
const snapSheetParts = {
  Body: ({ children, ...props }: LcSnapSheetBodyProps): Html => (
    <div {...attributes({ class: "lc-snap-sheet-body", data: { slot: "snap-sheet-body" } }, props)}>
      {children}
    </div>
  ),
}

/** A sheet on the bottom edge of a phone's screen that stays there and rests at a few heights, such as a list over a map. */
function SnapSheet({ children, ...props }: LcSnapSheetProps): Html {
  const [options, rest] = parse("snap_sheet", "LcSnapSheet", props)
  const { until: breakpoint, rests, snap, handleAttributes } = options
  if (children == null) throw new TypeError("LcSnapSheet needs content")
  const list = rests as string[]
  if (snap && !list.includes(snap))
    throw new TypeError(
      `Invalid snap: ${JSON.stringify(snap)}. Expected one of its rests: ${list.map((rest) => JSON.stringify(rest)).join(", ")}`,
    )
  const resting = snap ?? (list[0] as string)
  const sameRests = list.join(" ") === DEFAULT_RESTS.join(" ")
  const labels = Object.fromEntries(
    ["peek", "half", "full"].map((rest) => [
      `label_${rest}`,
      t(`lostcoords.ui.snap_sheet.${rest}`),
    ]),
  )
  const handle = (
    <button
      {...attributes(
        {
          type: "button",
          aria: { label: t("lostcoords.ui.snap_sheet.resize"), expanded: resting !== list[0] },
          data: { slot: "snap-sheet-handle", ...labels },
        },
        handleAttributes ?? {},
      )}
    />
  )
  return (
    <div
      {...attributes(
        {
          class: lcClass("lc-snap-sheet", breakpoint ? `until-${breakpoint}` : null),
          data: {
            slot: "snap-sheet",
            controller: "lc-snap-sheet",
            snap: resting,
            lc_snap_sheet_rests: sameRests ? null : list.join(" "),
          },
        },
        rest,
      )}
    >
      {handle}
      {collect(children, "LcSnapSheet", snapSheetParts).all}
    </div>
  )
}

export const LcSnapSheet = Object.assign(scoped(SnapSheet), {
  Body: part<LcSnapSheetBodyProps>("LcSnapSheet", "Body"),
})
