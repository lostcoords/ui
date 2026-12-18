/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
// What the compiler must accept and refuse of the kit's components. `bin/lint types` compiles it: a good
// usage that stops compiling fails, and so does a `@ts-expect-error` line that no longer errors.
import {
  Fragment,
  h,
  LcAvatar,
  LcBadge,
  LcButton,
  LcButtonLinkTo,
  LcCombobox,
  LcComboboxOption,
  LcDialog,
  LcIconButton,
  LcIconButtonLinkTo,
  LcImage,
  LcListRow,
  LcMenu,
  LcMenuOption,
  LcNavList,
  LcReorder,
  LcTable,
  LcTabs,
  lcMenuTriggerAttributes,
} from "./index.ts"

// Props: enums, icons, flags, times, the element's attributes and data-, aria- and hx- ones.
export const good = (
  <>
    <LcButton
      variant="secondary"
      size="lg"
      icon="map-pin"
      iconPosition="end"
      block
      hx-post="/search/locate"
    >
      Use my location
    </LcButton>
    <LcButton busy data-test="x" aria-label="Locate" class="mt-2" disabled onclick="go()" />
    <LcButton availableAt={new Date()} waitingLabel="Wait %{seconds}" />
    <LcButtonLinkTo url="/search" size="lg">
      Start choosing
    </LcButtonLinkTo>
    <LcIconButton label="Undo" icon="arrow-uturn-left" hx-post="/deck/undo" />
    <LcIconButtonLinkTo label="Back" url="/" icon="arrow-left" />
    <LcAvatar name="Alex" as="button" size="lg" />
    <LcBadge tone="success">New</LcBadge>
  </>
)

// @ts-expect-error iconPostion is no prop (the compiler suggests iconPosition)
export const typo = <LcButton iconPostion="end">Use</LcButton>
// @ts-expect-error snake_case is the Ruby helper's spelling; TSX takes camelCase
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
export const hxValues = (
  <LcButton
    hx-post="/x"
    hx-vals='{"id": 3}'
    hx-swap="outerHTML transition:true"
    hx-method="patch"
    hx-boost={false}
    hx-preserve
    hx-push-url={true}
    hx-on:click="go()"
    hx-target:inherited="#main"
    {...{ "hx-on::after-request": "done()", "hx-status:404": "none" }}
  >
    Use
  </LcButton>
)
// @ts-expect-error hx-vals is text: a component writes no JSON for it
export const hxHash = <LcButton hx-vals={{ id: 3 }}>Use</LcButton>
// @ts-expect-error hx-swap takes a swap style
export const hxSwap = <LcButton hx-swap="inner">Use</LcButton>
// @ts-expect-error hx-method takes a request method
export const hxMethod = <LcButton hx-method="fetch">Use</LcButton>
// @ts-expect-error a flag that htmx reads by its presence takes only true
export const hxFlag = <LcButton hx-preserve={false}>Use</LcButton>
// TypeScript checks no hyphenated JSX name a component lacks, but a props object holds to the names htmx 4 reads.
// @ts-expect-error htmx 4 reads no hx-tagret
export const hxTypo: Parameters<typeof LcButton>[0] = { "hx-tagret": "#main" }
// An app types its htmx attributes by merging into HtmxAttributes (from "@lostcoords/ui/jsx" in an app).
declare module "./index.ts" {
  interface HtmxAttributes {
    "hx-fixture-route"?: "/members" | "/projects"
  }
  interface HtmxSwapStyles {
    "fixture-slide": true
  }
  interface ImageSources {
    "logo.svg": true
  }
}
export const hxRoute = <LcButton hx-fixture-route="/members">Use</LcButton>
export const hxOwnSwap = <LcButton hx-swap="fixture-slide swap:100ms">Use</LcButton>
// @ts-expect-error the merged type refuses a route that is not listed
export const hxOtherRoute = <LcButton hx-fixture-route="/nowhere">Use</LcButton>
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
export const sizedImage = <LcImage source="logo.svg" alt="" width={180} />
// @ts-expect-error alt must describe the image or be empty for decoration
export const noAlt = <LcImage source="logo.svg" />
// @ts-expect-error the app's image sources restrict the logical names
export const unknownAsset = <LcImage source="other.svg" alt="" />

// Parts are static members of their component, typed by the YAML.
export const dialog = (
  <LcDialog id="confirm" title="Delete?">
    <LcDialog.Footer>
      <LcDialog.Close label="Cancel" />
    </LcDialog.Footer>
  </LcDialog>
)
export const tabs = (
  <LcTabs id="t" label="Sections">
    <LcTabs.Panel label="One">first</LcTabs.Panel>
    <LcTabs.Panel label="Two">second</LcTabs.Panel>
  </LcTabs>
)
export const wrongPart = (
  <LcDialog id="confirm" title="Delete?">
    {/* @ts-expect-error the dialog has no Panel part */}
    <LcDialog.Panel label="x" />
  </LcDialog>
)

// A component that reads the page takes a host; one that doesn't has none.
export const hosted = <LcTable host={{ path: "/cards", query: { page: "2" } }} />
// @ts-expect-error a button reads nothing from the page
export const noHost = <LcButton host={{ path: "/" }} />

// Functions that return attributes to spread.
export const triggerAttributes: Record<string, string> = lcMenuTriggerAttributes({ id: "menu" })

// Parts: each one takes the props of its element, its positional arguments as props, and the kit helper's
// options where it renders one (a dialog's Close is an LcButton).
export const parts = (
  <>
    <LcDialog id="confirm" title="Delete?">
      <LcDialog.Close variant="ghost" data-test="cancel" />
      <LcDialog.Close label="Keep it" size="lg" />
      <LcDialog.Footer class="gap-2" data-test="footer">
        <LcDialog.Close />
        Delete
      </LcDialog.Footer>
    </LcDialog>
    <LcTabs id="t" label="Sections">
      <LcTabs.Panel label="One" data-test="one">
        first
      </LcTabs.Panel>
      <LcTabs.Panel label="Two" value="two">
        second
      </LcTabs.Panel>
    </LcTabs>
    <LcNavList label="Main">
      <LcNavList.Link url="/" icon="home">
        Home
      </LcNavList.Link>
      <LcNavList.Group title="Account">
        <LcNavList.Link url="/profile">Profile</LcNavList.Link>
      </LcNavList.Group>
    </LcNavList>
    <LcReorder id="cards" label="Cards" url="/cards/order">
      <LcReorder.Item title="First" value="1">
        <LcReorder.Handle />
      </LcReorder.Item>
    </LcReorder>
    <LcTable host={{ path: "/cards", query: {} }} id="cards" label="Cards">
      <LcTable.Sort label="Name" key="name" first="desc" />
      <LcTable.SelectAll matching={40} />
      <LcTable.Select value={1} label="Alex" />
      <LcTable.Actions url="/cards/archive" method="post">
        Archive
      </LcTable.Actions>
    </LcTable>
    <LcMenu id="menu" label="Actions">
      <LcMenuOption label="Rename" value="rename" />
    </LcMenu>
    <LcCombobox id="city" name="city" label="City" src="/cities" />
    <LcComboboxOption label="Osaka" value="osaka" detail="Japan" keywords="kansai" />
    <LcListRow title="Alex" />
  </>
)

export const partsTypos = (
  <>
    <LcDialog id="confirm" title="Delete?">
      {/* @ts-expect-error variant is not one of LcButton's (did you mean primary?) */}
      <LcDialog.Close variant="primry" />
    </LcDialog>
    <LcDialog id="confirm" title="Delete?">
      {/* @ts-expect-error a prop the close button has no use for (did you mean label?) */}
      <LcDialog.Close lable="Cancel" />
    </LcDialog>
    <LcTabs id="t" label="Sections">
      {/* @ts-expect-error a panel needs its label */}
      <LcTabs.Panel>first</LcTabs.Panel>
    </LcTabs>
    <LcTabs id="t" label="Sections">
      {/* @ts-expect-error a panel's attributes are a div's: href belongs to <a> */}
      <LcTabs.Panel label="One" href="/x">
        first
      </LcTabs.Panel>
    </LcTabs>
    <LcNavList label="Main">
      {/* @ts-expect-error a group needs its title */}
      <LcNavList.Group label="Account" />
    </LcNavList>
    <LcNavList label="Main">
      {/* @ts-expect-error an icon is an IconName */}
      <LcNavList.Link url="/" icon="hom">
        Home
      </LcNavList.Link>
    </LcNavList>
    <LcTable host={{ path: "/cards", query: {} }}>
      {/* @ts-expect-error a sort column needs its key */}
      <LcTable.Sort label="Name" />
    </LcTable>
    <LcTable host={{ path: "/cards", query: {} }}>
      {/* @ts-expect-error first is asc or desc */}
      <LcTable.Sort label="Name" key="name" first="up" />
    </LcTable>
    <LcTable host={{ path: "/cards", query: {} }}>
      {/* @ts-expect-error the actions bar needs its url */}
      <LcTable.Actions>Archive</LcTable.Actions>
    </LcTable>
    {/* @ts-expect-error valeu is no prop of a combobox option (did you mean value?) */}
    <LcComboboxOption label="Osaka" valeu="osaka" />
    {/* @ts-expect-error a menu option's tone is default or destructive */}
    <LcMenuOption label="Rename" tone="huge" />
  </>
)
