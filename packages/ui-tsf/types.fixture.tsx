// What the compiler must accept and refuse of the kit's components. `bin/typecheck` compiles it: a good
// usage that stops compiling fails, and so does a `@ts-expect-error` line that no longer errors.
import {
  LcAvatar,
  LcBadge,
  LcButton,
  LcButtonLinkTo,
  LcDialog,
  LcIconButton,
  LcIconButtonLinkTo,
  LcTable,
  LcTabs,
  lcMenuTriggerAttributes,
} from "./index.ts"

// Props: enums, icons, flags, times, the element's attributes and data-, aria- and hx- ones.
export const good = (
  <>
    <LcButton variant="secondary" size="lg" icon="map-pin" iconPosition="end" block hx-post="/search/locate">
      Use my location
    </LcButton>
    <LcButton busy data-test="x" aria-label="Locate" class="mt-2" disabled onclick="go()" />
    <LcButton availableAt={new Date()} waitingLabel="Wait %{seconds}" />
    <LcButtonLinkTo url="/search" size="lg">Start choosing</LcButtonLinkTo>
    <LcIconButton label="Undo" icon="arrow-uturn-left" hx-post="/deck/undo" />
    <LcIconButtonLinkTo label="Back" url="/" icon="arrow-left" />
    <LcAvatar name="Alex" as="button" size="lg" />
    <LcBadge tone="success">New</LcBadge>
  </>
)

// @ts-expect-error iconPostion is no prop (the compiler suggests iconPosition)
export const typo = <LcButton iconPostion="end">Use</LcButton>
// @ts-expect-error snake_case is the core's spelling; TSX takes camelCase
export const snake = <LcButton icon_position="end">Use</LcButton>
// @ts-expect-error a variant outside the union
export const variant = <LcButton variant="huge">Use</LcButton>
// @ts-expect-error a flag takes a boolean
export const flag = <LcButton block="yes">Use</LcButton>
// @ts-expect-error icon is an IconName, not any string
export const icon = <LcButton icon="map-pinn">Use</LcButton>
// @ts-expect-error a time is a Date
export const time = <LcButton availableAt="2026-12-13T10:00:00Z" />
// @ts-expect-error href is an attribute of <a>, not of <button>
export const href = <LcButton href="/search">Use</LcButton>
// @ts-expect-error hx- attributes are written as in HTML: hx-post, not hxPost
export const hx = <LcButton hxPost="/x">Use</LcButton>
// @ts-expect-error an option of another component
export const other = <LcBadge variant="primary">New</LcBadge>

// Required positional arguments.
// @ts-expect-error label names an icon button
export const noLabel = <LcIconButton icon="arrow-uturn-left" />
// @ts-expect-error a link needs its url
export const noUrl = <LcButtonLinkTo>Start</LcButtonLinkTo>
// @ts-expect-error an icon button link needs both
export const noUrl2 = <LcIconButtonLinkTo label="Back" />
// @ts-expect-error a dialog needs its id
export const noId = <LcDialog title="x" />

// Builders: the block gets a typed builder.
export const dialog = (
  <LcDialog id="confirm" title="Delete?">
    {(d) => d.footer({}, d.close({ label: "Cancel" }))}
  </LcDialog>
)
export const tabs = (
  <LcTabs id="t" label="Sections">
    {(tabs) => [tabs.panel({ label: "One" }, "first"), tabs.panel({ label: "Two" }, "second")]}
  </LcTabs>
)
export const wrongBuilder = (
  <LcDialog id="confirm" title="Delete?">
    {/* @ts-expect-error the dialog builder has no panel */}
    {(d) => d.panel({ label: "x" })}
  </LcDialog>
)

// A component that reads the page takes a host; one that doesn't has none.
export const hosted = <LcTable host={{ path: "/cards", query: { page: "2" } }} />
// @ts-expect-error a button reads nothing from the page
export const noHost = <LcButton host={{ path: "/" }} />

// Functions that return attributes to spread.
export const triggerAttributes: Record<string, string> = lcMenuTriggerAttributes({ id: "menu" })
