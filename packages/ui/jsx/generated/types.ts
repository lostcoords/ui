// Written by bin/spec from spec/ and config/locales: do not edit.
import type { IconName } from "../components/icon.tsx"
import type { Host } from "../host.ts"
import type { ImageSource } from "../index.ts"
import type { Attributes, Child, ElementAttributes } from "../spec.ts"

/** The props of LcAlert. */
export type LcAlertProps = ElementAttributes<"div"> & {
  /** What it says: its text; elements and parts follow it */
  children?: Child
  /** A bold first line above the message */
  title?: Child
  /** Its colour role and icon: default is a note in the text's own colour; destructive, for an error, is role="alert", announced at once, the others role="status" */
  tone?: "default" | "primary" | "success" | "warning" | "destructive"
}

/** The props of Actions. */
export type LcAlertActionsProps = ElementAttributes<"div"> & {
  /** Its content */
  children?: Child
}

/** The props of LcAppHeader. */
export type LcAppHeaderProps = ElementAttributes<"header"> & {
  /** Its content, or a block that gets the builder and adds its parts */
  children?: Child
  /** The scrolled bar's look: glass for a bar as wide as the page, bar for one narrower, which reads as a floating pill */
  variant?: "thick" | "bar"
  /** Attributes for the bar, such as a max width */
  barAttributes?: Attributes
  /** Names it for a view transition while one runs, so it stays put as the page changes; a named element is a backdrop root, so the name applies only then */
  transitionName?: string
}

/** The props of Nav. */
export type LcAppHeaderNavProps = ElementAttributes<"nav", never, "currentPath" | "dockUntil" | "equal" | "indicator" | "label" | "orientation" | "scroll" | "size" | "sizeUntil" | "slide" | "transitionName"> & Partial<LcNavListProps> & {
  /** Its links, or a block that gets the builder and adds them */
  children?: Child
}

/** The props of Start. */
export type LcAppHeaderStartProps = ElementAttributes<"div"> & {
  /** Its content */
  children?: Child
}

/** The props of Actions. */
export type LcAppHeaderActionsProps = ElementAttributes<"div"> & {
  /** Its content */
  children?: Child
}

/** The props of LcAvatar. */
export type LcAvatarProps = ElementAttributes<"span" | "button"> & {
  /** The person's name: the accessible name, and where the initials come from */
  name?: string
  /** Its content in place of the initials, such as an emoji */
  children?: Child
  /** Sets the initials, which otherwise come from the name */
  initials?: string
  /** A photo. The initials and the colour show while it loads and stay if it fails; once it has loaded it paints on the page's own fill and covers them, so a transparent photo shows neither */
  src?: string
  /** A fixed CSS colour for the fill, with white initials; a light one, or a theme colour that turns light in dark mode, needs its own --lc-avatar-color */
  color?: string
  /** A name, or any step of the spacing scale (7); it sets --lc-avatar-size */
  size?: "xs" | "sm" | "md" | "lg" | "xl" | "2xl" | number
  /** A ring inside the avatar's own footprint, for the current person */
  ring?: boolean
  /** button makes the avatar the control, such as a picker's trigger; it needs a name */
  as?: "span" | "button"
  /** Attributes for the photo, such as loading: "lazy" */
  imageAttributes?: Attributes
}

/** The props of LcAvatarBadge. */
export type LcAvatarBadgeProps = ElementAttributes<"span" | "button" | "label"> & {
  /** A Heroicon name */
  icon: IconName
  /** Names it; a control needs one, and a mark without one is hidden */
  label?: Child
  /** span is a mark; button and label are 44px controls, and a label needs for: and shows the ring while the hidden input after it has focus */
  as?: "span" | "button" | "label"
  /** sm for a mark, md for a control */
  size?: "sm" | "md" | null
}

/** The props of LcAvatarStack. */
export type LcAvatarStackProps = ElementAttributes<"span"> & {
  /** Its avatars */
  children?: Child
  /** Pins its avatars to one size: a name or any step of the spacing scale */
  size?: "xs" | "sm" | "md" | "lg" | number
  /** sm tucks each avatar further under the one before and drops the row's padding, for a stack in a line of text */
  overlap?: "md" | "sm"
  /** Names the group ("Alex, Sam and Jamie") */
  label?: Child
  /** Attributes for the inner row that overlaps the avatars, such as a controller target */
  rowAttributes?: Attributes
}

/** The props of LcAvatarUpload. */
export type LcAvatarUploadProps = ElementAttributes<"div"> & {
  /** The avatar in place of the kit's, such as a colour picker's button around an lc_avatar; blank, the kit renders its own */
  children?: Child
  /** The file input's name, such as "user[avatar]"; form.avatar_upload passes the attribute's */
  name: string
  /** The name the avatar stands for: its initials and its accessible name */
  person?: string
  /** The photo it has now */
  src?: string
  /** The avatar's initials, which otherwise come from person:, as on lc_avatar */
  initials?: string
  /** The avatar's fill under the initials, as on lc_avatar, such as the member's colour */
  color?: string
  /** Attributes for the avatar, such as a style that sets --lc-avatar-color for a light colour */
  avatarAttributes?: Attributes
  /** button: a button beside the avatar picks a photo, and one removes it; icon: a camera icon on the avatar's corner, named by label:, picks one, and opens a menu of Change and Remove while there is a photo and remove:; false: no trigger, for your own <label for> the input or an element inside with data-action="lc-avatar-upload#choose" */
  trigger?: "button" | "icon" | false
  /** The text of the button that picks a photo, which names the file input */
  label?: Child
  /** The name of a checkbox that asks the server to remove the photo, such as "user[remove_avatar]"; shown while there is one */
  remove?: string
  /** A question the icon's menu's Remove asks first, in the kit's confirm dialog, such as "Remove your photo?" */
  removeConfirm?: string
  /** The id of a text field, such as the name field, whose value the initials follow as it is typed */
  initialsFrom?: string
  /** The file types it takes */
  accept?: string
  /** The width and height of the cropped image it uploads, in pixels; a smaller photo is never scaled up */
  cropSize?: number
  /** Adds quarter turns and a straighten slider to the crop */
  rotate?: boolean
  /** The avatar's size, as on lc_avatar */
  size?: "xs" | "sm" | "md" | "lg" | "xl" | "2xl" | number
  /** As on lc_field; marks the input invalid */
  error?: Child
  /** Disables picking and removing */
  disabled?: boolean
  /** Attributes for the file input, such as direct_upload: true */
  inputAttributes?: Attributes
}

/** The props of LcBadge. */
export type LcBadgeProps = ElementAttributes<"span"> & {
  /** Its text, which truncates; or pass a block */
  children?: Child
  /** A colour role overrides the default colours of brand marks and familiar symbols */
  tone?: "default" | "primary" | "success" | "warning" | "destructive"
  /** Square by default, round in running text unless you choose square */
  shape?: "square" | "round" | null
  /** Scales the badge to the surrounding text in a sentence */
  inline?: boolean
  /** A decorative Heroicon, brand mark or app icon before the label */
  icon?: string
}

/** The props of LcBreadcrumb. */
export type LcBreadcrumbProps = ElementAttributes<"nav"> & {
  /** The trail, as [label, url] pairs; the last is the current page and needs no URL */
  items: Child | readonly (Child | readonly [Child, string])[]
  /** Names the navigation */
  label?: Child
}

/** The props of LcButton. */
export type LcButtonProps = ElementAttributes<"button"> & {
  /** Its text; or pass a block */
  children?: Child
  /** How much it stands out */
  variant?: "primary" | "secondary" | "outline" | "ghost" | "glass" | "inset"
  /** A colour role that keeps the variant's emphasis, so a destructive action can stay quiet */
  tone?: "default" | "destructive"
  /** Height and padding */
  size?: "sm" | "md" | "lg"
  /** stacked puts the icon over a small label, for a toolbar of actions that must fit a phone; adaptive does so only while the nearest container is narrow (a container query, so one of your containers must be an ancestor) */
  layout?: "inline" | "stacked" | "adaptive"
  /** Lifts it with a shadow over a map or a photo, a ghost or outline button also taking the page's fill so what is behind doesn't show through */
  elevated?: boolean
  /** Fills the width of its row */
  block?: boolean
  /** A Heroicon name beside the content */
  icon?: IconName
  /** Which side of the content the icon sits on */
  iconPosition?: "start" | "end"
  /** Disables it and marks it busy (aria-busy): it keeps its look, and a spinner turns over its content, as on the submit button of a form that is sending */
  busy?: boolean
  /** The moment it can be pressed, a Time from your server, so a reload keeps the wait: until then it is aria-disabled and counts down, and once it can be pressed a screen reader hears so */
  availableAt?: Date
  /** What it says while it waits, %{seconds} standing for the seconds left and %{time} for them as m:ss (1:30); "<content> in %{seconds} s" by default, and "<content> in %{time}" for a wait of a minute or more */
  waitingLabel?: string
}

/** The props of LcButtonLinkTo. */
export type LcButtonLinkToProps = ElementAttributes<"a"> & {
  /** Its text; or pass a block */
  children?: Child
  /** Where it goes, as for link_to and button_to; with a block it is the first argument */
  url: string
  /** How much it stands out */
  variant?: "primary" | "secondary" | "outline" | "ghost" | "glass" | "inset"
  /** A colour role that keeps the variant's emphasis, so a destructive action can stay quiet */
  tone?: "default" | "destructive"
  /** Height and padding */
  size?: "sm" | "md" | "lg"
  /** stacked puts the icon over a small label, for a toolbar of actions that must fit a phone; adaptive does so only while the nearest container is narrow (a container query, so one of your containers must be an ancestor) */
  layout?: "inline" | "stacked" | "adaptive"
  /** Lifts it with a shadow over a map or a photo, a ghost or outline button also taking the page's fill so what is behind doesn't show through */
  elevated?: boolean
  /** Fills the width of its row */
  block?: boolean
  /** A Heroicon name beside the content */
  icon?: IconName
  /** Which side of the content the icon sits on */
  iconPosition?: "start" | "end"
}

/** The props of LcButtonTo. */
export type LcButtonToProps = ElementAttributes<"button", "button_to"> & {
  /** Its text; or pass a block */
  children?: Child
  /** Where it goes, as for link_to and button_to; with a block it is the first argument */
  url: string
  /** How much it stands out */
  variant?: "primary" | "secondary" | "outline" | "ghost" | "glass" | "inset"
  /** A colour role that keeps the variant's emphasis, so a destructive action can stay quiet */
  tone?: "default" | "destructive"
  /** Height and padding */
  size?: "sm" | "md" | "lg"
  /** stacked puts the icon over a small label, for a toolbar of actions that must fit a phone; adaptive does so only while the nearest container is narrow (a container query, so one of your containers must be an ancestor) */
  layout?: "inline" | "stacked" | "adaptive"
  /** Lifts it with a shadow over a map or a photo, a ghost or outline button also taking the page's fill so what is behind doesn't show through */
  elevated?: boolean
  /** Fills the width of its row */
  block?: boolean
  /** A Heroicon name beside the content */
  icon?: IconName
  /** Which side of the content the icon sits on */
  iconPosition?: "start" | "end"
  /** Attributes for button_to's form, which the kit gives display: contents */
  formAttributes?: Attributes
  /** The moment it can be pressed, a Time from your server, so a reload keeps the wait: until then it is aria-disabled and counts down, and once it can be pressed a screen reader hears so */
  availableAt?: Date
  /** What it says while it waits, %{seconds} standing for the seconds left and %{time} for them as m:ss (1:30); "<content> in %{seconds} s" by default, and "<content> in %{time}" for a wait of a minute or more */
  waitingLabel?: string
}

/** The props of LcCard. */
export type LcCardProps = ElementAttributes<string> & {
  /** Its content, which it stacks */
  children?: Child
  /** Its padding, and the gap between its children: md is --lc-card-padding (the theme's --spacing-inset by default), sm a step less and lg a step more, for a card that holds one roomy block; none drops the padding, the gap and the border and clips to the corners, so rows meet the edge */
  padding?: "md" | "sm" | "lg" | "none"
  /** destructive tints the edge, for a danger zone */
  tone?: "default" | "destructive"
  /** page fills it with the page's colour, for a card on a muted band; its tiles and fields then take the page's fills; interactive is a card that is one link or button, which fills, takes a shadow and lifts under the pointer and while it has data-hovered. For an interactive card with a stretched title link, add one class to the card. On hover or keyboard focus, lc-feedback-quiet underlines the title, lc-feedback-standard fills the surface and lc-feedback-elevated adds a shadow to the fill. All three deepen the fill on press and leave trailing actions independent. */
  variant?: "default" | "page" | "interactive"
  /** The element */
  as?: string
}

/** The props of LcCarousel. */
export type LcCarouselProps = ElementAttributes<"section"> & {
  /** Its content, or a block that gets the builder and adds its parts */
  children?: Child
  /** Names the carousel, such as "Photos of Sagyo Cafe" */
  label: Child
  /** The slide it opens at, counting from 0 */
  start?: number
  /** A dot per slide between previous and next */
  dots?: true | false
  /** Names the previous button */
  previousLabel?: Child
  /** Names the next button */
  nextLabel?: Child
  /** Names each slide by its place, and is what the status reads out; %{index} and %{count} stand for the slide and the number of slides */
  positionLabel?: Child
  /** Shows where the reader is, such as 2 / 5, between previous and next */
  counter?: boolean
  /** Attributes for the row that scrolls */
  viewportAttributes?: Attributes
}

/** The props of Slide. */
export type LcCarouselSlideProps = ElementAttributes<"div"> & {
  /** The slide's content */
  children?: Child
}

/** The props of LcCheckbox. */
export type LcCheckboxProps = ElementAttributes<"label" | "input"> & {
  /** The label's text; nil renders the control in a label that is only its hit area, which then needs aria: { label: } */
  label: Child
  /** Content under the label of a card, such as a preview */
  children?: Child
  /** The input's name */
  name?: string
  /** The input's value */
  value?: string | number
  /** Starts checked */
  checked?: boolean
  /** Submitted while unchecked, as Rails' check_box does; nil omits it */
  uncheckedValue?: string | null
  /** A line under the label that describes the control */
  hint?: Child
  /** As hint:, and marks the control invalid */
  error?: Child
  /** Attributes for the <input> beyond its id, aria: and its own (disabled:, required:, form:), which reach it as keywords, such as its data:; class: and the rest place the label */
  inputAttributes?: Attributes
  /** card draws the whole label as a selectable tile, for plan or theme pickers; a block adds content under the label; tile draws it as a card with no drawn box, its selection shown by the border and fill; chip draws a lightly outlined pill with a solid fill and a check when chosen */
  variant?: "default" | "card" | "tile" | "chip"
  /** The icon of the tile that leads a variant: :tile choice, in the kit or the app (see lc_icon) */
  icon?: string
  /** round is a 22px circle, for rows you include or select */
  shape?: "square" | "round"
}

/** The props of LcChoiceGroup. */
export type LcChoiceGroupProps = ElementAttributes<"fieldset", never, "error" | "hint" | "id" | "legend" | "size" | "skipIf"> & Partial<LcFieldsetProps> & {
  /** The checkboxes, radios or switches */
  children?: Child
  /** Names the group; the rest is lc_fieldset's */
  legend: Child
  /** The choices side by side, 2 to 4 to a row from the sm breakpoint; stacked by default */
  columns?: 2 | 3 | 4 | null
}

/** The props of LcCodeBlock. */
export type LcCodeBlockProps = ElementAttributes<"div"> & {
  /** The code, as text. Without it, the block adds the sources with code.source */
  children?: Child
  /** The id the block's parts start from; a random one by default */
  id?: string
  /** Names the block: the tab list of several sources, and the region and the copy button of one */
  label?: string
  /** What the code is written in, such as ruby, erb or tsx: the language tag, and the data-language the highlighter reads */
  language?: string
  /** A name for a block of one source, shown beside its language */
  title?: string
  /** The lines a long source shows before a button that shows the rest; nil shows every line */
  maxLines?: number
  /** true shows the copy button always; hover shows it while a pointer is over the block or focus is in it */
  copy?: true | "hover"
  /** Joins the block to what is above it inside a surface that rounds both: square corners and a hairline on top, as under the preview of a card with no padding */
  attached?: boolean
}

/** The props of Source. */
export type LcCodeBlockSourceProps = ElementAttributes<"div"> & {
  /** The code, as text */
  children: Child
  /** The source's tab */
  label?: Child
  /** What the code is written in, such as ruby, erb or tsx: the language tag, and the data-language the highlighter reads */
  language?: string
  /** A name for a block of one source, shown beside its language */
  title?: string
  /** What the source is called in code; its label by default */
  value?: string
  /** An icon before its tab's label (see lc_icon) */
  icon?: string
}

/** The props of LcCollapsible. */
export type LcCollapsibleProps = ElementAttributes<"details"> & {
  /** Its content, or a block that gets the builder and adds its parts */
  children?: Child
  /** The summary; or a summary part renders your own */
  title?: Child
  /** Starts open */
  open?: boolean
  /** card sits on a card's surface; plain drops it, for a collapsible inside a card or a list */
  variant?: "card" | "plain"
  /** marker is the browser's triangle; chevron a chevron that turns, at the row's end with a title; none, for a summary that shows its state itself */
  indicator?: "marker" | "chevron" | "none"
  /** Which end of the summary the chevron sits at: end, turning down to up, or start, before the title, pointing along the line and turning down as it opens */
  indicatorPosition?: "end" | "start"
  /** Attributes for the <summary>, such as a class that lays it out */
  summaryAttributes?: Attributes
  /** Names an accordion: of the collapsibles that share a group, one is open at a time (the <details name>) */
  group?: string
}

/** The props of Summary. */
export type LcCollapsibleSummaryProps = ElementAttributes<"summary"> & {
  /** The summary's content, in place of title: */
  children?: Child
}

/** The props of LcColumns. */
export type LcColumnsProps = ElementAttributes<string> & {
  /** The groups that flow into columns */
  children?: Child
  /** 2 from lg, or 3 from xl (2 from md) */
  count?: 2 | 3
  /** The element */
  as?: string
}

/** The props of LcCombobox. */
export type LcComboboxProps = ElementAttributes<"div" | "input"> & {
  /** The text field's id; its listbox, panel and results take it as their prefix */
  id: string
  /** The form field's name, which the chosen option's value is sent under; multiple: adds [] */
  name?: string
  /** Names the field and its options; inside lc_field, with the field's id, the field's label does */
  label?: Child
  /** Options filtered in the browser: strings, [label, value], or [label, value, { detail:, keywords:, leading:, data: }], where data: and other attributes reach the option. Without JavaScript they are a native select */
  choices?: readonly unknown[]
  /** The URL the field loads its options from as the person types, with the text in param:, answered with lc_combobox_results */
  src?: string
  /** The text's query parameter */
  param?: string
  /** The chosen value, or a list with multiple:. With src: the field can't look up its label: pass [label, value], or a list of them */
  value?: string | number | readonly (string | number)[]
  /** The field's placeholder */
  placeholder?: string
  /** Keeps text that matches no option, and sends it as the value */
  freeText?: boolean
  /** Chooses several, shown as chips that each remove */
  multiple?: boolean
  /** The note when nothing matches; %{query} stands for the text */
  empty?: Child
  /** A leading Heroicon */
  icon?: IconName
  /** The field's height */
  size?: "sm" | "md" | "lg"
  /** Attributes for the text field beyond its aria: and its own (required:, disabled:, autofocus:), which reach it as keywords, such as its data:; class: and the rest place the root */
  inputAttributes?: Attributes
}

/** The props of LcComboboxOption. */
export type LcComboboxOptionProps = ElementAttributes<"div"> & {
  /** Its text, which the field shows once it is chosen */
  label: Child
  /** What the form sends; the label by default */
  value?: string | number
  /** A line under the label */
  detail?: Child
  /** Words the browser filter matches without showing them */
  keywords?: string
  /** Content before the label, such as an avatar, hidden from assistive technology so the label stays the name */
  leading?: Child
  /** Marks it chosen (aria-selected); lc_combobox marks the options its value names itself */
  selected?: boolean
}

/** The props of LcComboboxResults. */
export type LcComboboxResultsProps = ElementAttributes<"turbo-frame"> & {
  /** The lc_combobox_option rows that match the request's text; none shows the empty note */
  children?: Child
  /** The combobox's id; by default the frame the request names in its Turbo-Frame header */
  id?: string
}

/** The props of LcConfirmDialog. */
export type LcConfirmDialogProps = ElementAttributes<"dialog"> & {
}

/** The props of LcContainer. */
export type LcContainerProps = ElementAttributes<string> & {
  /** Its content */
  children?: Child
  /** page pads its sides with the gutter or the safe-area inset, whichever is wider; reading and form are narrower measures */
  size?: "page" | "reading" | "form"
  /** The element */
  as?: string
}

/** The props of LcCopyButton. */
export type LcCopyButtonProps = ElementAttributes<"span"> & {
  /** Its text; "Copy" by default, "Share" with share: */
  label?: Child
  /** The text it copies */
  value?: string
  /** The id of the element whose text it copies, instead of value: */
  source?: string
  /** { title:, text:, url: } for the device's share sheet, where the browser has one; elsewhere it copies value:, which is url: or text: by default */
  share?: { title?: string; text?: string; url?: string }
  /** What it says once copied */
  copiedLabel?: Child
  /** What a screen reader hears once copied, such as "Link copied"; copied_label: by default. The button holds the width of its longest label, so a long status here keeps it narrow */
  copiedStatus?: string
  /** What it says when copying failed */
  errorLabel?: Child
  /** Milliseconds before it reads as before */
  resetAfter?: number
  /** true for an icon button, ghost unless variant: says otherwise; the label stays its name */
  iconOnly?: boolean
  /** Shows only the icon, as a square button, below this breakpoint, where icon_only: does at every width; the label stays its name */
  iconOnlyUntil?: "sm" | "md" | "lg" | null
  /** The Heroicon it rests on; document-duplicate to copy, arrow-up-on-square to share */
  icon?: IconName
  /** Fills the width of its row */
  block?: boolean
  /** Shows its label in every state, the icon alone saying copied or failed and the status saying it in words, so the button keeps its label's width */
  keepLabel?: boolean
  /** As on lc_button; secondary, or ghost with icon_only: */
  variant?: "primary" | "secondary" | "outline" | "ghost" | "glass" | "inset" | null
  /** As on lc_button */
  size?: "sm" | "md" | "lg"
  /** Attributes for the <button> inside, such as disabled: or form:; class: and the rest land on the root around it and the fallback field */
  buttonAttributes?: Attributes
}

/** The props of LcDescriptionList. */
export type LcDescriptionListProps = ElementAttributes<"dl"> & {
  /** Its content, or a block that gets the builder and adds its parts */
  children?: Child
}

/** The props of Item. */
export type LcDescriptionListItemProps = ElementAttributes<"div"> & {
  /** The term */
  term: Child
  /** Its detail */
  children?: Child
}

/** The props of LcDialog. */
export type LcDialogProps = ElementAttributes<"dialog"> & {
  /** Its content, or a block that gets the builder and adds its parts */
  children?: Child
  /** The dialog's id */
  id: string
  /** The heading that names it */
  title: Child
  /** A line under the title that describes it */
  description?: Child
  /** Names the trigger; needed unless trigger: false or a trigger part renders your own */
  label?: Child
  /** button (the label), icon (an icon button named by the label), rendered HTML for the icon button's content, or false for the dialog alone. Any element with data-lc-dialog-open="<id>" opens it too, and openDialog does */
  trigger?: "button" | "icon" | false | Child
  /** The trigger's lc_button variant. Without one the button trigger is secondary and the icon trigger is quiet, a ghost whose icon grows when it is hovered, focused or open; with one the icon trigger takes that variant's fill */
  triggerVariant?: "primary" | "secondary" | "outline" | "ghost" | "glass" | "inset" | null
  /** The trigger's size */
  triggerSize?: "sm" | "md" | "lg"
  /** The trigger's Heroicon: the icon trigger's glyph, or beside the button trigger's label */
  icon?: IconName
  /** context is compact, over a light scrim, and opens beside the control that opened it, as a menu's follow-up does */
  variant?: "modal" | "context"
  /** Opens a dialog of any size beside the control that opened it from sm up, over a clear backdrop, as a picker panel does */
  anchored?: boolean
  /** Its width from sm up; below sm every dialog is a sheet as wide as the screen. A modal is md by default */
  size?: "sm" | "md" | "lg" | "xl" | null
  /** As on lc_sheet */
  detents?: "fit" | "large" | readonly ["medium", "large"]
  /** Opens it as it arrives: a dialog in a Turbo frame's response or a stream opens by itself, and once closed leaves a frame it is all the contents of (lc_modal_frame). Pair it with trigger: false */
  open?: boolean
  /** A drawer at every width, against the screen's start or end edge: a menu or a filter panel. sm wide unless size: says */
  edge?: "start" | "end" | null
  /** With open:, the address the page takes on a visit of its own, as on lc_sheet */
  pageUrl?: string
  /** With open:, closing leaves it where it arrived, as on lc_sheet */
  keepInFrame?: boolean
  /** Names the ✕ */
  closeLabel?: Child
  /** The edge of the control that opened a context or anchored dialog that it opens from, as on lc_popover: bottom opens it below, top above, and it flips where there is no room. Without side: and align: it grows upward from the control's bottom end corner */
  side?: "bottom" | "top" | null
  /** How a context or anchored dialog lines up along that edge, as on lc_popover; start and end follow the writing direction */
  align?: "end" | "start" | "center" | null
  /** center puts the title and description in the middle of the header from sm up, the ✕ kept in the corner; phones centre them already */
  titleAlign?: "start" | "center"
  /** Attributes for the default trigger */
  triggerAttributes?: Attributes
}

/** The props of Close. */
export type LcDialogCloseProps = ElementAttributes<"button", never, "availableAt" | "block" | "busy" | "elevated" | "icon" | "iconPosition" | "layout" | "size" | "tone" | "variant" | "waitingLabel"> & Partial<LcButtonProps> & {
  /** The button's text; "Cancel" by default */
  label?: Child
}

/** The props of Trigger. */
export type LcDialogTriggerProps = Attributes & {
  /** Renders your own trigger, or a function of the attributes that wire it to the dialog */
  children?: Child | ((attributes: Attributes) => Child)
}

/** The props of Footer. */
export type LcDialogFooterProps = ElementAttributes<"div"> & {
  /** The actions */
  children?: Child
}

/** The props of LcDock. */
export type LcDockProps = ElementAttributes<"div"> & {
  /** Its content, or a block that gets the builder and adds its parts */
  children?: Child
  /** The breakpoint from which it hides, or false for a dock at every width */
  until?: "sm" | "md" | "lg" | false
  /** Names it for a view transition while one runs (see lc_app_header) */
  transitionName?: string
}

/** The props of Menu. */
export type LcDockMenuProps = ElementAttributes<"div"> & {
  /** Its actions, or a block that gets the builder and adds them */
  children?: Child
  /** Names the button and its menu */
  label: Child
  /** The button's Heroicon */
  icon?: IconName
  /** The menu's id; made from the label by default */
  id?: string
}

/** The props of Action. */
export type LcDockActionProps = ElementAttributes<"button" | "a"> & {
  /** Names the button, or the action */
  label: Child
  /** Its Heroicon */
  icon: IconName
  /** Makes it a link */
  href?: string
}

/** The props of MenuAction. */
export type LcDockMenuActionProps = ElementAttributes<"button" | "a"> & {
  /** Names the button, or the action */
  label: Child
  /** Its Heroicon */
  icon: IconName
  /** Makes it a link */
  href?: string
  /** Fills the main action */
  primary?: boolean
}

/** The props of Nav. */
export type LcDockNavProps = ElementAttributes<"nav", never, "currentPath" | "dockUntil" | "equal" | "indicator" | "label" | "orientation" | "scroll" | "size" | "sizeUntil" | "slide" | "transitionName"> & Partial<LcNavListProps> & {
  /** Its links, or a block that gets the builder and adds them */
  children?: Child
}

/** The props of LcDocsShell. */
export type LcDocsShellProps = ElementAttributes<"div"> & {
  /** The sidebar, usually lc_nav_list; below lg it fills a menu above the page */
  navigation: Child
  /** The column beside the page from xl, usually lc_toc; it stacks whatever you pass, such as a toc above a list of related pages */
  contents?: Child
  /** Names the menu that holds the navigation below lg */
  menuLabel?: Child
  /** Names the sidebar */
  sidebarLabel?: Child
  /** Attributes for the <main>, such as a max width for a reading page */
  mainAttributes?: Attributes
}

/** The props of LcEmojiPicker. */
export type LcEmojiPickerProps = ElementAttributes<"div"> & {
  /** The form field's name */
  name: string
  /** Names the group and the panel */
  label: Child
  /** The chosen emoji; with none, and no quick choices, the field is blank until one is picked */
  value?: string
  /** A few choices shown as they are, native radios that work without JavaScript */
  quick?: readonly string[]
  /** Emoji used lately */
  recent?: readonly string[]
  /** Remembers recent emoji in the browser under this name */
  recentScope?: string
  /** Submits the form on a choice */
  autoSubmit?: boolean
  /** lg widens the panel */
  size?: "md" | "lg"
  /** Your own copy of the catalog; the engine serves one by default */
  catalogUrl?: string
  /** Attributes for the button that opens the panel */
  triggerAttributes?: Attributes
  /** Attributes for the panel */
  panelAttributes?: Attributes
  /** Host settings for this render, overriding those supplied by connectHost */
  host?: Host
}

/** The props of LcEmptyState. */
export type LcEmptyStateProps = ElementAttributes<"div"> & {
  /** Content below the text, such as an action */
  children?: Child
  /** The heading */
  title?: Child
  /** A line of muted text under it */
  text?: Child
  /** A Heroicon in a round badge above */
  icon?: IconName
  /** Your own markup above in place of icon:, such as an illustration or a mascot */
  media?: Child
  /** The heading's level */
  level?: 2 | 1 | 3 | 4 | 5 | 6
  /** Its padding: lg is a section's, md the page's inset all round, for one that sits in a list, none for one inside a container that pads */
  padding?: "lg" | "md" | "none"
  /** card puts it on an lc_card, which class: and the other attributes then land on */
  variant?: "plain" | "card"
}

/** The props of LcErrorSummary. */
export type LcErrorSummaryProps = ElementAttributes<"div"> & {
  /** A list of [message, control_id], a model's errors, or plain messages */
  errors: Child | readonly (Child | readonly [Child, string])[] | null
  /** The alert's title */
  title?: Child
}

/** The props of LcField. */
export type LcFieldProps = ElementAttributes<"div"> & {
  /** Its content, or a block that gets the builder and adds its parts */
  children?: Child | ((control: Attributes & { id: string }) => Child)
  /** The label */
  label: Child
  /** The control's id, which the label, hint and error follow */
  id: string
  /** A line under the control that describes it */
  hint?: Child
  /** A message or a list of them, such as record.errors.full_messages_for(:name); marks the control invalid */
  error?: Child
  /** Marks the control required */
  required?: boolean
  /** Says "(optional)" after the label, for a form whose fields are mostly required */
  optional?: boolean
  /** sm is the compact field for dense forms, with a caption label closer to its control */
  size?: "md" | "sm"
}

/** The props of LcFieldset. */
export type LcFieldsetProps = ElementAttributes<"fieldset"> & {
  /** The controls it names */
  children?: Child
  /** Names the group */
  legend: Child
  /** With an id, aria-describedby points at the hint and error */
  id?: string
  /** As on lc_field */
  hint?: Child
  /** As on lc_field; marks the fieldset data-invalid */
  error?: Child
  /** As on lc_field */
  size?: "md" | "sm"
  /** A CSS selector: inside lc_form_steps, while it matches in the form the fieldset is hidden and disabled, so its fields neither stop Next nor submit */
  skipIf?: string
}

/** The props of LcFileDrop. */
export type LcFileDropProps = ElementAttributes<"label"> & {
  /** The file input, instead of name */
  children?: Child
  /** Builds the input; a block renders your own instead (form.file_drop passes the form's), which must have class lc-sr-only */
  name?: string
  /** The zone's heading, which names the input */
  title: Child
  /** A line under the title */
  hint?: Child
  /** A decorative button's text inside the label, which already names the input */
  button?: Child
  /** The badge's Heroicon */
  icon?: IconName
  /** The file types it takes */
  accept?: string
  /** Takes several files */
  multiple?: boolean
  /** The most one file may weigh, in bytes (10.megabytes); a larger one is refused with a message beside the list */
  maxBytes?: number | null
  /** The most the files may weigh together, in bytes; a file that would pass it is refused */
  maxTotal?: number | null
  /** Shrinks a picked image to this longest side in pixels in the browser, which also leaves out the camera's EXIF (its position and device): JPEG, or PNG for a transparent one. A GIF, an SVG or an image the browser can't open goes as it is */
  maxEdge?: number | null
  /** Shows a thumbnail of each picked image in the list */
  preview?: boolean
  /** Marks the input invalid and shows under the zone */
  error?: Child
  /** Disables the input */
  disabled?: boolean
  /** Attributes for the input name: builds */
  inputAttributes?: Attributes
}

/** The props of LcFormWith. */
export type LcFormWithProps = ElementAttributes<"form", "form_with"> & {
  /** The form's fields */
  children?: Child
  /** card makes the form the card, so it needs no wrapper element */
  variant?: "default" | "card"
  /** With variant: :card, the card's padding, as on lc_card */
  padding?: "md" | "sm" | "lg" | "none"
  /** Makes the form a stack with this gap, as on lc_stack; inset on a card by default */
  gap?: "tight" | "related" | "heading" | "content" | "group" | "inset" | "section" | "region" | null
  /** The form's attributes, as form_with takes them */
  html?: Attributes
  /** Validates on the server as a person leaves a field they changed (true) or as they type (:input), and updates only that field; the action renders the form again when lc_validating? */
  validate?: false | true | "input"
  /** Asks before a person leaves the page with changes the form hasn't saved, or closes the dialog the form is in; a string is the question */
  warnUnsaved?: false | true | string
  /** Keeps what a person types in the tab's session storage and puts it back after Back or a reload, until the form saves; never a password or a file */
  draft?: boolean
  /** Submits it through the host (Turbo or htmx) as a field changes: true, or the milliseconds to wait after the last key (300 by default). A change waits for the request in flight. :change sends a text field only once it has changed (it lost focus, or Enter), never while typing; :connect sends the form once as it arrives, not when Back brings it back */
  autoSubmit?: false | true | number | "change" | "connect"
  /** Attributes to set as it submits and put back if it fails, { selector => { attribute => value } }; :scope is the form, nil removes. A second submit waits */
  optimistic?: Attributes
  /** Start a tracked form dirty after a failed save */
  modelErrors?: boolean
}

/** The props of LcFormSteps. */
export type LcFormStepsProps = ElementAttributes<"div"> & {
  /** Its content, or a block that gets the builder and adds its parts */
  children?: Child
  /** The id each step's fieldset id starts from ("<id>-1"), which the URL's hash names */
  id: string
  /** Names the stepper above the steps */
  label: Child
  /** The index of the step the form opens on, from 0, such as the step a failed submit's errors are in; without one it opens on the step the URL's hash names, or on the first step with an invalid field, or the first */
  step?: number | null
  /** The text of a submit button at the end of the last step; leave it out to put your own in the last step */
  submit?: Child
  /** The Back button's text */
  backLabel?: Child
  /** The Next button's text */
  nextLabel?: Child
}

/** The props of Step. */
export type LcFormStepsStepProps = ElementAttributes<"fieldset"> & {
  /** The step's name: its fieldset's legend and its entry in the stepper */
  title: Child
  /** The step's fields */
  children?: Child
  /** The step's name in the stepper, when the title is too long for it; the title stays the legend */
  label?: Child
  /** As on lc_fieldset, but before the fields */
  hint?: Child
  /** A CSS selector: while it matches inside the form, the step is disabled, so its fields neither stop Next nor submit, and Next, Back and the stepper pass over it. Not on the last step. To pass over one part of a step, put data-lc-skip-if on any element in it, or skip_if: on an lc_fieldset */
  skipIf?: string
  /** A CSS selector: Next is disabled, and the stepper's links don't go past the step, until it matches inside the form. Whatever the page does to make it match (an element a search renders, an attribute a script sets) is the step becoming ready */
  readyIf?: string
}

/** The props of Echo. */
export type LcFormStepsEchoProps = ElementAttributes<"span"> & {
  /** The name of the field whose answer it shows, such as "signup[email]" */
  name: string
  /** What it shows while the field has no answer */
  blank?: Child
  /** What it shows in place of the answer once there is one, such as "Yes" */
  filled?: Child
}

/** The props of LcTw. */
export type LcTwProps = Attributes & {
  /** Class lists to merge, later ones winning */
  classes?: Child
}

/** The props of LcGlass. */
export type LcGlassProps = ElementAttributes<string> & {
  /** Its content */
  children?: Child
  /** Its look: bar a pill with a hairline, panel and menu rounded, disc a round button; menu and picker lift further and go solid on phones */
  variant?: "bar" | "panel" | "disc" | "menu" | "picker"
  /** The element */
  as?: string
}

/** The props of LcHeading. */
export type LcHeadingProps = ElementAttributes<string> & {
  /** Its text; or pass a block */
  children?: Child
  /** Its place in the outline, 1 to 6 */
  level?: 2 | 1 | 3 | 4 | 5 | 6
  /** Its look, apart from its level */
  size?: "heading" | "display" | "title" | "compact" | "subheading"
  /** A look from a breakpoint up, such as { sm: :title } for a heading that grows from sm; the keys are sm, md and lg */
  sizeFrom?: Attributes | null
  /** Its colour role, as lc_text's tone:; default is the foreground */
  tone?: "default" | "muted" | "primary" | "success" | "warning" | "destructive" | "on_primary"
  /** Functional for everyday headings, expressive for feature titles and brand for the wordmark. Size and heading level stay independent */
  typeface?: "functional" | "expressive" | "brand"
  /** true links it to itself (it needs id:); an id links it to an element around it, such as its <section>, which a plain element takes as data-lc-anchor-target to keep sticky chrome off its top edge when the link scrolls to it */
  anchor?: boolean | string
  /** Sets text in a heading role without making it a heading, such as an amount in a row (:span) */
  as?: string
}

/** The props of LcHotkeysDialog. */
export type LcHotkeysDialogProps = ElementAttributes<"dialog"> & {
  /** Its heading */
  title?: Child
}

/** The props of LcIcon. */
export type LcIconProps = ElementAttributes<"svg"> & {
  /** A Heroicon such as "check", a brand mark such as "brand-codex", or an icon from app/assets/icons (registerIcons in TypeScript). App icons take precedence. */
  name: string
  /** The Heroicons set: outline 24px, solid 24px, mini 20px, micro 16px */
  variant?: "outline" | "solid" | "mini" | "micro"
  /** Names it, so it is an image a screen reader announces; without one it is decoration */
  label?: Child
}

/** The props of LcIconBadge. */
export type LcIconBadgeProps = ElementAttributes<"span"> & {
  /** An emoji or a short text; or pass icon:, or a block */
  children?: Child
  /** A Heroicon name; content or a block takes an emoji or a glyph of your own */
  icon?: IconName
  /** A name, or any step of the spacing scale (7); it sets --lc-icon-badge-size and the glyph is a share of it */
  size?: "sm" | "md" | "lg" | "xl" | number
  /** Its corners: square keeps the kit's radius, round is a circle */
  shape?: "square" | "round"
  /** plain drops the tile, so the glyph is the badge, as at the start of a list row */
  variant?: "default" | "plain"
  /** Its colour role */
  tone?: "default" | "primary" | "success" | "warning" | "destructive"
}

/** The props of LcIconButton. */
export type LcIconButtonProps = ElementAttributes<"button"> & {
  /** Its accessible name */
  label: Child
  /** Its content in place of icon: */
  children?: Child
  /** A Heroicon name; a block renders other content instead, such as an avatar */
  icon?: IconName
  /** The button's size */
  size?: "sm" | "md" | "lg"
  /** The icon's size; size: by default */
  iconSize?: "sm" | "md" | "lg" | null
  /** Its corners: round is a circle, square the kit's radius */
  shape?: "round" | "square"
  /** As on lc_button */
  variant?: "primary" | "secondary" | "outline" | "ghost" | "glass" | "inset"
  /** As on lc_button */
  tone?: "default" | "destructive"
  /** As on lc_button, a shadow and the page's fill for a ghost or outline one, for a control over a map or a photo */
  elevated?: boolean
  /** true shows the label on hover and keyboard focus; text shows that text and describes the button with it. The lc-tooltip span around the button is then its outer element, which class: and the other attributes land on */
  tooltip?: Child
  /** Attributes for the button itself (the link of lc_icon_button_link_to), such as its id:, aria:, data: or disabled:; they join the rest without tooltip:, when the button is the outer element */
  buttonAttributes?: Attributes
  /** A number in a badge on its corner, such as the filters that are on or the requests waiting; 0 shows none, and past 99 it reads 99+ */
  count?: number | null
  /** What a screen reader hears for the count, which describes the button, %{count} standing for it; the number by default */
  countLabel?: Child
}

/** The props of LcIconButtonLinkTo. */
export type LcIconButtonLinkToProps = ElementAttributes<"a"> & {
  /** Its accessible name */
  label: Child
  /** Where it goes, as for link_to and button_to */
  url: string
  /** Its content in place of icon: */
  children?: Child
  /** A Heroicon name; a block renders other content instead, such as an avatar */
  icon?: IconName
  /** The button's size */
  size?: "sm" | "md" | "lg"
  /** The icon's size; size: by default */
  iconSize?: "sm" | "md" | "lg" | null
  /** Its corners: round is a circle, square the kit's radius */
  shape?: "round" | "square"
  /** As on lc_button */
  variant?: "primary" | "secondary" | "outline" | "ghost" | "glass" | "inset"
  /** As on lc_button */
  tone?: "default" | "destructive"
  /** As on lc_button, a shadow and the page's fill for a ghost or outline one, for a control over a map or a photo */
  elevated?: boolean
  /** true shows the label on hover and keyboard focus; text shows that text and describes the button with it. The lc-tooltip span around the button is then its outer element, which class: and the other attributes land on */
  tooltip?: Child
  /** Attributes for the button itself (the link of lc_icon_button_link_to), such as its id:, aria:, data: or disabled:; they join the rest without tooltip:, when the button is the outer element */
  buttonAttributes?: Attributes
  /** A number in a badge on its corner, such as the filters that are on or the requests waiting; 0 shows none, and past 99 it reads 99+ */
  count?: number | null
  /** What a screen reader hears for the count, which describes the button, %{count} standing for it; the number by default */
  countLabel?: Child
}

/** The props of LcIconButtonTo. */
export type LcIconButtonToProps = ElementAttributes<"button", "button_to"> & {
  /** Its accessible name */
  label: Child
  /** Where it goes, as for link_to and button_to */
  url: string
  /** Its content in place of icon: */
  children?: Child
  /** A Heroicon name; a block renders other content instead, such as an avatar */
  icon?: IconName
  /** The button's size */
  size?: "sm" | "md" | "lg"
  /** The icon's size; size: by default */
  iconSize?: "sm" | "md" | "lg" | null
  /** Its corners: round is a circle, square the kit's radius */
  shape?: "round" | "square"
  /** As on lc_button */
  variant?: "primary" | "secondary" | "outline" | "ghost" | "glass" | "inset"
  /** As on lc_button */
  tone?: "default" | "destructive"
  /** As on lc_button, a shadow and the page's fill for a ghost or outline one, for a control over a map or a photo */
  elevated?: boolean
  /** true shows the label on hover and keyboard focus; text shows that text and describes the button with it. The lc-tooltip span around the button is then its outer element, which class: and the other attributes land on */
  tooltip?: Child
  /** Attributes for the button itself (the link of lc_icon_button_link_to), such as its id:, aria:, data: or disabled:; they join the rest without tooltip:, when the button is the outer element */
  buttonAttributes?: Attributes
  /** Attributes for button_to's form */
  formAttributes?: Attributes
  /** A number in a badge on its corner, such as the filters that are on or the requests waiting; 0 shows none, and past 99 it reads 99+ */
  count?: number | null
  /** What a screen reader hears for the count, which describes the button, %{count} standing for it; the number by default */
  countLabel?: Child
}

/** The props of LcImage. */
export type LcImageProps = ElementAttributes<"img"> & {
  /** The asset's logical name, such as logo.svg. Rails reads its dimensions from SVG, PNG, GIF, JPEG, WebP or AVIF. TypeScript takes the dimensions from the host's image resolver */
  source: ImageSource
  /** Describes the image, or an empty string for a decorative one */
  alt: string
  /** Overrides the asset's width in pixels */
  width?: number
  /** Overrides the asset's height in pixels */
  height?: number
  /** Outline draws a faint inset edge around a photograph on either theme */
  variant?: "plain" | "outline"
  /** Host settings for this render, overriding those supplied by connectHost */
  host?: Host
}

/** The props of LcReveal. */
export type LcRevealProps = ElementAttributes<string> & {
  /** Its content */
  children?: Child
  /** The element */
  as?: string
  /** Stays shown once it has been seen; false hides it again as it leaves */
  once?: true | false
  /** How much of it must be on screen, from 0 to 1 */
  threshold?: number
  /** Grows or shrinks the screen it enters, as a CSS margin such as "0px 0px -10% 0px" */
  margin?: string
}

/** The props of LcInfiniteScroll. */
export type LcInfiniteScrollProps = ElementAttributes<"div"> & {
  /** The list's id, the same on every page: the next page is read from the element with it */
  id: string
  /** This page's items */
  children?: Child
  /** The next page: its URL, nil on the last page, or a Pagy object on Rails (anything with page and next, and page_url if it has one) */
  next: unknown
  /** The list element */
  as?: "ul" | "ol" | "div"
  /** The link to the next page, shown while it loads and without JavaScript */
  moreLabel?: Child
  /** HTML attributes for the list element */
  itemsAttributes?: Attributes
  /** When the first page after this one loads: :auto as the link comes into view, :manual when the link is pressed (every page after it then loads by itself) */
  start?: "auto" | "manual"
  /** The query parameter next: sets to the page number when it builds the URL from a Pagy object without page_url */
  pageParam?: string
}

/** The props of LcInline. */
export type LcInlineProps = ElementAttributes<string> & {
  /** Its content */
  children?: Child
  /** The space between its children */
  gap?: "tight" | "related" | "heading" | "content" | "group" | "inset" | "section" | "region"
  /** The element */
  as?: string
}

/** The props of LcInput. */
export type LcInputProps = ElementAttributes<"input"> & {
  /** The form field's name */
  name?: string
  /** Its value; a Date or Time is written the way type: :date, :time, :datetime-local, :month or :week reads it, and so are min: and max: */
  value?: string | number | Date
  /** The input type, with its keyboard and autofill defaults; otp is a one-time code in even, spaced digits */
  type?: "text" | "search" | "email" | "password" | "tel" | "url" | "number" | "date" | "time" | "datetime-local" | "month" | "week" | "otp"
  /** Height and padding */
  size?: "sm" | "md" | "lg"
  /** outline has a fine edge and the page colour, filled is a pill for search in a picker or sheet, and plain is text alone for a row that draws the focus ring. For a soft rectangle set --lc-field-edge to transparent and tint --lc-field-fill */
  variant?: "outline" | "filled" | "plain"
  /** A number typed as text with the digit keyboard, so nothing spins, scrolls or rounds it */
  numeric?: "integer" | "decimal" | null
  /** A leading Heroicon */
  icon?: IconName
  /** Text or markup inside the field's start, such as a currency symbol */
  leading?: Child
  /** Text or markup inside the field's end, such as a unit or a clear button */
  trailing?: Child
  /** Writes a date or time field's value out under it in the page's locale (I18n.locale) as it changes, as Intl.DateTimeFormat's dateStyle: long is 2026年12月10日 in Japanese */
  format?: "short" | "medium" | "long" | "full" | null
  /** Shows how many characters it holds under the field, out of its maxlength: when it has one, and describes the field to a screen reader as it takes focus. The counter's span takes class: and the rest in place of the input */
  charCount?: boolean
  /** Focuses it as the page arrives, but not on a phone or tablet, where the keyboard would open on every page, which the autofocus attribute does; :initial only when the browser loaded the page, not for a Turbo visit */
  focusOnLoad?: true | "initial" | null
  /** Attributes for the <input> beyond its id, aria: and its own (placeholder:, autocomplete:, required:), which reach it as keywords, such as its data:. class: and the rest land on the outer element: the input, or the span around it with icon:, leading:, trailing: or format: */
  inputAttributes?: Attributes
}

/** The props of LcKbd. */
export type LcKbdProps = ElementAttributes<"kbd"> & {
  /** A key or a combination joined by +, such as "mod+k", "shift+enter" or "esc"; mod is ⌘ on Apple platforms and Ctrl elsewhere */
  keys: string | readonly string[]
}

/** The props of LcLazyFrame. */
export type LcLazyFrameProps = ElementAttributes<"turbo-frame" | "div"> & {
  /** The frame's id; under Turbo the page at src: answers with a turbo-frame of the same id, under htmx with the frame's content */
  id: string
  /** A placeholder of your own, instead of the skeleton lines */
  children?: Child
  /** The URL it loads once it reaches the screen */
  src: string
  /** How many skeleton lines stand in for the content */
  skeleton?: number
  /** Reloads it this often, such as "15s" or 15.seconds; nil never does */
  poll?: string | number | null
  /** The link to src: that stands in for the frame without JavaScript */
  linkLabel?: Child
  /** The rel attribute on the fallback link, such as "nofollow" */
  linkRel?: string | null
  /** Pads what the frame shows of its own until its content arrives (the placeholder, the message and retry a failed load shows, the link without JavaScript), not the content: sm or md, as a card pads, where the frame sits flush in a tile */
  padding?: "none" | "sm" | "md"
  /** HTML attributes for the row a failed load shows, its message and retry, such as data: */
  errorAttributes?: Attributes
}

/** The props of LcLink. */
export type LcLinkProps = ElementAttributes<"a"> & {
  /** Its text; or pass a block */
  children?: Child
  /** Where it goes; with a block it is the first argument */
  url: string
  /** Its colour: default is the text's own, or muted or primary */
  tone?: "default" | "muted" | "primary"
  /** Its type size: the text's own by default, or small for a citation or a secondary link under body text */
  size?: "default" | "small"
  /** Covers the card (variant interactive) or list row it sits in, which shows its focus ring; its text stays the name, and other controls stay above it */
  stretch?: boolean
}

/** The props of LcListChoice. */
export type LcListChoiceProps = ElementAttributes<"label"> & {
  /** The row's main line; or pass a block */
  title?: Child
  /** The row's content, instead of a title */
  children?: Child
  /** The input's name */
  name: string
  /** The input's value */
  value: string | number
  /** Starts chosen */
  checked?: boolean
  /** A radio, or a checkbox for a choice of several */
  type?: "radio" | "checkbox"
  /** As on lc_list_row */
  subtitle?: Child
  /** As on lc_list_row */
  icon?: IconName
  /** Disables its hidden input */
  disabled?: boolean
  /** Attributes for the hidden input */
  inputAttributes?: Attributes
}

/** The props of LcListField. */
export type LcListFieldProps = ElementAttributes<"div" | "fieldset" | "span"> & {
  /** The label column's text, which names the control */
  label: Child
  /** The control */
  children?: Child
  /** Stands for the label in a narrow row; the label stays the accessible name */
  icon?: IconName
  /** Makes the label a <label> for the control with this id */
  id?: string
  /** plain drops the row's panel, for a field drawn inside another element, such as a collapsible's summary */
  variant?: "surface" | "plain"
  /** fieldset names a group of controls with a legend; span sits inside phrasing content */
  as?: "div" | "fieldset" | "span"
}

/** The props of LcListGroup. */
export type LcListGroupProps = ElementAttributes<"ul"> & {
  /** Its rows */
  children?: Child
  /** Use grouped for settings, plain inside a panel and activity for a history with optional artwork, metadata and trailing actions. */
  variant?: "grouped" | "plain" | "activity"
}

/** The props of LcListItem. */
export type LcListItemProps = ElementAttributes<string> & {
  /** Its main line */
  title: Child
  /** Its trailing content */
  children?: Child
  /** As on lc_list_row */
  subtitle?: Child
  /** As on lc_list_row */
  icon?: IconName
  /** Links the title to this URL and stretches the link over the row it sits in */
  link?: string
  /** Attributes for the title's link */
  linkAttributes?: Attributes
  /** As on lc_list_row */
  tone?: "default" | "destructive"
  /** The element; :button makes it one action filling its row */
  as?: string
}

/** The props of LcListMotion. */
export type LcListMotionProps = ElementAttributes<string> & {
  /** Its rows */
  children?: Child
  /** The element */
  as?: string
  /** A CSS selector for the rows that close when a refresh drops them, where they are not the list's own children ("li:has(> h3), h3 + ul > li") */
  item?: string
}

/** The props of LcListRow. */
export type LcListRowProps = ElementAttributes<string> & {
  /** The row's main line; without one the block is the whole row */
  title?: Child
  /** The row's trailing content, or all of it without a title */
  children?: Child
  /** A second line under the title */
  subtitle?: Child
  /** A Heroicon name, or your own markup such as a logo */
  icon?: IconName
  /** Makes it a link: with a title the title is the link and covers the row, so the block can hold controls of its own; without one the row is the <a>. For a linked row, add one class to the row. On hover or keyboard focus, lc-feedback-quiet underlines the title, lc-feedback-standard fills the surface and lc-feedback-elevated adds a shadow to the fill. All three deepen the fill on press and leave trailing actions independent. */
  href?: string
  /** With a title and href:, attributes for the title's link, such as data: { turbo_frame: "_top" } */
  linkAttributes?: Attributes
  /** Its padding above and below: sm a step less, for a dense list, lg a step more; its sides stay, so its text lines up with the group's other rows and heading. none drops it all, for content that pads itself */
  padding?: "md" | "sm" | "lg" | "none"
  /** destructive is the row that deletes or leaves: destructive ink, and a destructive hover on a link or button */
  tone?: "default" | "destructive"
  /** Makes a titled row a disclosure: the row is its summary with a chevron that turns, and the block opens below it */
  collapsible?: boolean
  /** Starts a collapsible row open */
  open?: boolean
  /** The row's element otherwise, such as :label around a switch or :button for a row that is one action */
  as?: string
}

/** The props of LcListSection. */
export type LcListSectionProps = ElementAttributes<"section"> & {
  /** The heading over the group */
  heading: Child
  /** Its rows */
  children?: Child
  /** A note under the group */
  footnote?: Child
  /** The heading's level */
  level?: 2 | 1 | 3 | 4 | 5 | 6
}

/** The props of LcMenu. */
export type LcMenuProps = ElementAttributes<"div"> & {
  /** Its content, or a block that gets the builder and adds its parts */
  children?: Child
  /** Names the menu, and is the button trigger's text */
  label?: Child
  /** The panel's id */
  id: string
  /** How the panel lines up along its trigger's edge; start and end follow the writing direction */
  align?: "end" | "start" | "center"
  /** Attributes for the panel, such as its width. class: and the rest land on the outer element: the host around the trigger and the panel, or the panel itself with trigger: false */
  panelAttributes?: Attributes
  /** The edge of its trigger it opens from; a panel that doesn't fit flips */
  side?: "bottom" | "top"
  /** button (the label), icon (an icon button named by the label), rendered HTML for the icon button's content, or false for the panel alone, inside an element of yours marked data-lc-menu that also holds its triggers (lc_menu_trigger_attributes); the kit runs the panel from that mark */
  trigger?: "button" | "icon" | false | Child
  /** The trigger's lc_button variant. Without one the button trigger is secondary and the icon trigger is quiet, a ghost whose icon grows when it is hovered, focused or open; with one the icon trigger takes that variant's fill */
  triggerVariant?: "primary" | "secondary" | "outline" | "ghost" | "glass" | "inset" | null
  /** The trigger's size */
  triggerSize?: "sm" | "md" | "lg"
  /** The icon trigger's Heroicon */
  icon?: IconName
  /** Attributes for the default trigger */
  triggerAttributes?: Attributes
}

/** The props of LcMenuGroup. */
export type LcMenuGroupProps = ElementAttributes<"div"> & {
  /** The heading over its options */
  label: Child
  /** Its options */
  children: Child
  /** The group's id, which its label's id starts from */
  id: string
}

/** The props of LcMenuOption. */
export type LcMenuOptionProps = ElementAttributes<"button" | "a", "button_to"> & {
  /** Its text; or pass a block */
  label?: Child
  /** Its content, in place of label */
  children?: Child
  /** Makes it a link, or with method: a form's button */
  href?: string
  /** destructive for an action that deletes or leaves */
  tone?: "default" | "destructive"
  /** Marks a link to the page the reader is on (aria-current="page"), in the primary colour */
  current?: boolean
  /** A leading Heroicon */
  icon?: IconName
  /** Other leading content, such as an avatar, hidden from assistive technology so the label stays the name */
  leading?: Child
  /** A second line */
  hint?: Child
  /** The key your page binds to the same action, shown at the item's end as lc_kbd shows it, such as "s" or "mod+shift+d", and said through aria-keyshortcuts; the kit doesn't press it */
  shortcut?: string
  /** Submits with this HTTP method, as button_to does */
  method?: string
  /** button_to's params */
  params?: Attributes
  /** Attributes for button_to's form */
  formAttributes?: Attributes
}

/** The props of LcMenuRadio. */
export type LcMenuRadioProps = ElementAttributes<"button" | "a", "button_to"> & {
  /** Its text; or pass a block */
  label?: Child
  /** Its content, in place of label */
  children?: Child
  /** Whether it is chosen */
  checked: true | false
  /** Sent with lc-menu:choose */
  value?: string | number
  /** Makes it a link, or with method: a form's button */
  href?: string
  /** destructive for an action that deletes or leaves */
  tone?: "default" | "destructive"
  /** A leading Heroicon */
  icon?: IconName
  /** Other leading content, such as an avatar, hidden from assistive technology so the label stays the name */
  leading?: Child
  /** A second line */
  hint?: Child
  /** Submits with this HTTP method, as button_to does */
  method?: string
  /** button_to's params */
  params?: Attributes
  /** Attributes for button_to's form */
  formAttributes?: Attributes
}

/** The props of LcMenuCheckbox. */
export type LcMenuCheckboxProps = ElementAttributes<"button"> & {
  /** Its text; or pass a block */
  label?: Child
  /** Its content, in place of label */
  children?: Child
  /** Whether it is chosen */
  checked: true | false
  /** destructive for an action that deletes or leaves */
  tone?: "default" | "destructive"
  /** switch draws a switch where the check would be, for a setting that turns on and off */
  variant?: "check" | "switch"
  /** A leading Heroicon */
  icon?: IconName
  /** Other leading content, such as an avatar, hidden from assistive technology so the label stays the name */
  leading?: Child
  /** A second line */
  hint?: Child
}

/** The props of LcMeter. */
export type LcMeterProps = ElementAttributes<"div"> & {
  /** Names the gauge, above it, and to a screen reader */
  label: Child
  /** The measurement */
  value: number
  /** The lowest value */
  min?: number
  /** The highest value */
  max?: number
  /** Values up to it are low */
  low?: number | null
  /** Values from it are high */
  high?: number | null
  /** The best value: in the low, middle or high range. With low:, high: or optimum: the fill is success in the best range, warning next to it and destructive beyond */
  optimum?: number | null
  /** What the value reads, beside the label and to a screen reader, such as "¥82,000 of ¥100,000"; the percentage by default, false for none */
  valueText?: Child
  /** The bar's thickness */
  size?: "md" | "sm" | "lg"
  /** Shows no label above the gauge, which a screen reader still names by it, for a gauge whose name its surroundings show */
  hideLabel?: boolean
  /** Attributes of the label */
  labelAttributes?: Attributes
  /** Attributes of the <meter> */
  barAttributes?: Attributes
}

/** The props of LcModalFrame. */
export type LcModalFrameProps = ElementAttributes<"turbo-frame" | "div"> & {
  /** What it holds on a visit of the dialog's own page */
  children?: Child
  /** The frame's id, which links name in data-turbo-frame, or in hx-target under htmx */
  id?: string
  /** A link with data-lc-remote-dialog naming the dialog opens it and loads this body. Use true to reserve a scrolling body or fit to let the content set its height and the surrounding dialog scroll. A skeleton keeps the loading announcement for screen readers only. */
  remoteDialog?: false | true | "fit"
}

/** The props of LcModulePreloadTags. */
export type LcModulePreloadTagsProps = Attributes & {
  /** The importmap names the page imports; "application" when none are given */
  entryPoints?: Child
}

/** The props of LcControllerPreloadTags. */
export type LcControllerPreloadTagsProps = Attributes & {
}

/** The props of LcNavList. */
export type LcNavListProps = ElementAttributes<"nav"> & {
  /** Its content, or a block that gets the builder and adds its parts */
  children?: Child
  /** Names the navigation */
  label: Child
  /** vertical is a column of links; horizontal lays them in one row that scrolls sideways and keeps the current link in view */
  orientation?: "vertical" | "horizontal"
  /** How the current link is marked: a fill behind it, or a bar under it over a rule, as tabs */
  indicator?: "fill" | "underline"
  /** sm is the compact row, for links that must fit a phone: less space either side of each link's text */
  size?: "md" | "sm"
  /** Makes the row compact (size: :sm) below this breakpoint and ordinary from it up, where size: :sm is compact at every width */
  sizeUntil?: "sm" | "md" | "lg" | null
  /** Slides the mark to the link pressed, over a transform, for a list that its links do not replace (tabs that show or hide panels, anchors); a list a frame or a visit replaces has no mark to slide, so its mark is simply at the new link, as it is by default */
  slide?: boolean
  /** Where the page is after a link swaps a frame, set before the new content paints: keep leaves it unless the frame's top (the row, when it is inside the frame) has gone above the sticky offset, and then brings it to that line; top always puts the frame's top at that line; false leaves the scroll to the app */
  scroll?: "keep" | "top" | false
  /** Gives each link an equal share of the row's width, as tabs, instead of the width of its text; a row too narrow for them still scrolls. Needs orientation: :horizontal */
  equal?: boolean
  /** Docks the links horizontally below this breakpoint and restores their orientation from it up. A vertical sidebar needs ungrouped links with the fill indicator. Only horizontal lists accept false to dock at every width */
  dockUntil?: "sm" | "md" | "lg" | false | null
  /** Names it for a view transition while one runs (see lc_app_header) */
  transitionName?: string
  /** The path of the page the reader is on, which a link with current: auto compares its URL with; the request's path by default */
  currentPath?: string
}

/** The props of Link. */
export type LcNavListLinkProps = ElementAttributes<"a"> & {
  /** The link's text; or the link's own content, in place of its icon, label and count (HTML, not text) */
  children?: Child
  /** Where it goes */
  url?: string
  /** A Heroicon before the label */
  icon?: IconName
  /** aria-current: page marks the page the reader is on; auto does when the link's URL is the page's, false never */
  current?: "auto" | "page" | false
  /** A muted number after the label */
  count?: string | number
}

/** The props of Group. */
export type LcNavListGroupProps = ElementAttributes<"li"> & {
  /** Names the group, above its links */
  title: Child
  /** Its links, or a block that gets the builder and adds them */
  children?: Child
}

/** The props of LcPage. */
export type LcPageProps = ElementAttributes<string> & {
  /** An optional full-width header followed by the sections of the page */
  children?: Child
  /** Directory stacks results, article limits line length, settings groups fields and dashboard arranges panels in a responsive grid */
  layout?: "directory" | "article" | "settings" | "dashboard"
  /** The element. Use div inside an existing main */
  as?: string
}

/** The props of LcPager. */
export type LcPagerProps = ElementAttributes<"nav"> & {
  /** The page before, as [title, url]; nil for none */
  previous?: readonly [Child, string] | null
  /** The page after, as [title, url]; nil for none */
  next?: readonly [Child, string] | null
  /** Names the navigation */
  label?: Child
  /** cards shows each page's title; icons is a pair of arrow buttons named by the pages, for a page's header */
  variant?: "cards" | "icons"
}

/** The props of LcPagination. */
export type LcPaginationProps = ElementAttributes<"nav"> & {
  /** A Pagy object, or anything with page and last (or pages); without a block or url:, its page_url(n) builds the links */
  pagy?: unknown
  /** Takes a page number and returns its URL */
  children?: (page: number) => string
  /** The current page, without a Pagy object */
  page?: number
  /** How many pages there are, without a Pagy object */
  pages?: number
  /** A URL with {page} where the number goes, such as projects_path(page: "{page}") */
  url?: string
  /** How many places the numbers and gaps take, as Pagy's slots: (its own, else 7); under 7 there is no first and last page and no gap */
  slots?: number | null
  /** Names the navigation */
  label?: Child
}

/** The props of LcMenuTriggerAttributes. */
export type LcMenuTriggerAttributesProps = ElementAttributes<"button"> & {
  /** The id of the panel it opens, an lc_menu or lc_popover rendered with trigger: false */
  id: string
}

/** The props of LcPopoverTriggerAttributes. */
export type LcPopoverTriggerAttributesProps = ElementAttributes<"button"> & {
  /** The id of the panel it opens, an lc_menu or lc_popover rendered with trigger: false */
  id: string
}

/** The props of LcPickerPanel. */
export type LcPickerPanelProps = ElementAttributes<"dialog"> & {
  /** Its content, or a block that gets the builder and adds its parts */
  children?: Child
  /** The dialog's id, which data-lc-dialog-open="<id>" on an element opens it by */
  id: string
  /** Names the dialog */
  label: Child
  /** Its width from sm up */
  size?: "md" | "lg"
}

/** The props of Search. */
export type LcPickerPanelSearchProps = ElementAttributes<"div"> & {
  /** Its content */
  children?: Child
}

/** The props of Tabs. */
export type LcPickerPanelTabsProps = ElementAttributes<"div"> & {
  /** Its content */
  children?: Child
}

/** The props of Body. */
export type LcPickerPanelBodyProps = ElementAttributes<"div"> & {
  /** Its content */
  children?: Child
}

/** The props of Footer. */
export type LcPickerPanelFooterProps = ElementAttributes<"footer"> & {
  /** Its content */
  children?: Child
}

/** The props of LcPopover. */
export type LcPopoverProps = ElementAttributes<"div"> & {
  /** Its content, or a block that gets the builder and adds its parts */
  children?: Child
  /** Names the trigger, and the panel unless title: does */
  label: Child
  /** A heading that names the panel */
  title?: Child
  /** The panel's id */
  id: string
  /** How the panel lines up along its trigger's edge; start and end follow the writing direction */
  align?: "end" | "start" | "center"
  /** Attributes for the panel, such as its width. class: and the rest land on the outer element: the host around the trigger and the panel, or the panel itself with trigger: false */
  panelAttributes?: Attributes
  /** The edge of its trigger it opens from; a panel that doesn't fit flips */
  side?: "bottom" | "top"
  /** button (the label), icon (an icon button named by the label), rendered HTML for the icon button's content, or false for the panel alone, inside an element of yours marked data-lc-popover that also holds its triggers (lc_popover_trigger_attributes); the kit runs the panel from that mark */
  trigger?: "button" | "icon" | false | Child
  /** The trigger's lc_button variant. Without one the button trigger is secondary and the icon trigger is quiet, a ghost whose icon grows when it is hovered, focused or open; with one the icon trigger takes that variant's fill */
  triggerVariant?: "primary" | "secondary" | "outline" | "ghost" | "glass" | "inset" | null
  /** The trigger's size */
  triggerSize?: "sm" | "md" | "lg"
  /** The icon trigger's Heroicon */
  icon?: IconName
  /** Attributes for the default trigger */
  triggerAttributes?: Attributes
  /** A hint: it also opens while a mouse rests on the trigger and closes when the pointer leaves the trigger and the panel. A tap, a click or a key toggles it as for any popover, and a click while it is open from a hover keeps it open */
  hover?: boolean
}

/** The props of Trigger. */
export type LcPopoverTriggerProps = Attributes & {
  /** Renders your own trigger with the attributes it yields */
  children?: Child | ((attributes: Attributes) => Child)
}

/** The props of LcProgress. */
export type LcProgressProps = ElementAttributes<"div"> & {
  /** Names the bar, above it, and to a screen reader */
  label: Child
  /** How far it has got; nil is indeterminate, for work whose length is unknown */
  value?: number | null
  /** The value when it is done */
  max?: number
  /** What the value reads, beside the label and to a screen reader, such as "3 of 10 lessons"; the percentage by default, false for none */
  valueText?: Child
  /** The fill's colour role */
  tone?: "default" | "success" | "warning" | "destructive"
  /** The bar's thickness */
  size?: "md" | "sm" | "lg"
  /** Shows no label above the bar, which a screen reader still names by it, for a bar whose name its surroundings show */
  hideLabel?: boolean
  /** Attributes of the label */
  labelAttributes?: Attributes
  /** Attributes of the <progress> */
  barAttributes?: Attributes
}

/** The props of LcProse. */
export type LcProseProps = ElementAttributes<"div"> & {
  /** Its content, as rendered Markdown writes it */
  children?: Child
  /** Its text size: large for an answer or an introduction that reads bigger than a page's body; --lc-reading-size sets any other */
  size?: "body" | "large"
  /** Its ink: muted, or default for the foreground, with the list markers following --lc-reading-marker */
  tone?: "muted" | "default"
  /** Links every h2, h3 and h4 with an id to itself, as rendered Markdown's headings do */
  anchors?: boolean
}

/** The props of LcRadio. */
export type LcRadioProps = ElementAttributes<"label" | "input"> & {
  /** As on lc_checkbox */
  label: Child
  /** As on lc_checkbox */
  children?: Child
  /** The input's name */
  name: string
  /** The input's value */
  value: string | number
  /** Starts checked */
  checked?: boolean
  /** A line under the label that describes the control */
  hint?: Child
  /** As hint:, and marks the control invalid */
  error?: Child
  /** Attributes for the <input> beyond its id, aria: and its own (disabled:, required:, form:), which reach it as keywords, such as its data:; class: and the rest place the label */
  inputAttributes?: Attributes
  /** As on lc_checkbox; tile draws it as a card with no drawn control, its selection shown by the border and fill */
  variant?: "default" | "card" | "tile" | "chip"
  /** The icon of the tile that leads a variant: :tile choice, in the kit or the app (see lc_icon) */
  icon?: string
}

/** The props of LcRating. */
export type LcRatingProps = ElementAttributes<"span" | "fieldset", never, "error" | "hint" | "id" | "legend" | "size" | "skipIf"> & Partial<LcFieldsetProps> & {
  /** With name:, the whole number of stars checked to start with; without it, the rating shown, such as 4.5 */
  value?: number
  /** The radios' name, which makes it an input; without one it only shows value: */
  name?: string
  /** Names the stars: the legend of an input, which needs one; a shown rating reads "4.5 out of 5" unless it is given */
  label?: Child
  /** How many stars */
  max?: number
  /** An input starts with a choice of no stars, which submits "", so a rating can be taken back */
  clearable?: boolean
}

/** The props of LcReorder. */
export type LcReorderProps = ElementAttributes<"div"> & {
  /** Its items */
  children?: Child
  /** The id the instructions' id starts from */
  id: string
  /** Names the list */
  label: Child
  /** Each item's hidden field, such as "member_ids[]": the form around the list sends the values in their new order */
  name?: string
  /** Submits the form around the list after each move, through Turbo, so the new order saves as it is made */
  submit?: boolean
  /** Sends the order here after each move, from a form of the list's own, so the list needs no form around it and its rows can hold forms of their own; needs name: */
  url?: string
  /** The HTTP method url: sends the order with */
  method?: "patch" | "post" | "put"
  /** With url:, attributes for the form the order is sent from, such as data: { turbo_frame: "_top" } */
  formAttributes?: Attributes
  /** plain draws no list group and wraps no row in a padded list row: the list is the items you give it, and class: on an item styles its row */
  variant?: "grouped" | "plain"
  /** handle: only a row's handle drags it. row: the whole row drags, the handle staying for the keyboard and screen readers: a mouse or pen drags after moving a few pixels, a finger after a long press (the page still scrolls under it), and a link, button or field in the row works as itself */
  drag?: "handle" | "row"
  /** Rows down the page, or items along a line that wraps, such as chips (the left and right arrows move them) */
  orientation?: "vertical" | "horizontal"
}

/** The props of Item. */
export type LcReorderItemProps = ElementAttributes<"li"> & {
  /** The item's main line, which names its handle and the announcements */
  title: Child
  /** Content that trails the title, before the handle; or, with the handle placed inside it, the whole row, the handle where it puts it */
  children?: Child
  /** The item's hidden field's value, such as its record's id */
  value: string | number
  /** false makes an item that can't be dragged or picked up for now: it stays in the list and its field is sent, and the others can move past it. It renders data-fixed and its handle hidden; your script removes data-fixed to let it move (a language switched on) and sets it to stop it again */
  draggable?: true | false
  /** As on lc_list_row */
  subtitle?: Child
  /** As on lc_list_row */
  icon?: IconName
}

/** The props of Handle. */
export type LcReorderHandleProps = ElementAttributes<"button", never, "buttonAttributes" | "count" | "countLabel" | "elevated" | "icon" | "iconSize" | "shape" | "size" | "tone" | "tooltip" | "variant"> & Partial<LcIconButtonProps> & {
}

/** The props of LcRowLink. */
export type LcRowLinkProps = ElementAttributes<"a" | "button" | "label"> & {
  /** Where it goes; without one it is a button */
  href?: string
  /** Its content */
  children?: Child
  /** On a link, its aria-current: true marks the chosen one of its set, page the page the reader is on, and auto marks page when the link's URL is the page's */
  current?: false | true | "page" | "auto"
  /** On a button: true or false makes it a toggle; pass false to the other rows of the set, and leave it out on a row that only opens something */
  pressed?: true | false | null
  /** Pulls the row out by its own padding, so its text lines up with a padded card's and its hover has room */
  bleed?: boolean
  /** label wraps a control, such as a radio, that the row picks; a link with href, a button without by default */
  as?: "a" | "button" | "label" | null
}

/** The props of LcSearch. */
export type LcSearchProps = ElementAttributes<"div"> & {
  /** The groups and results, when they are rendered with the page instead of requested */
  children?: Child
  /** Names the dialog and the field */
  label: Child
  /** The URL the field requests as the user types, with the query in param:, answered with lc_search_group and lc_search_result */
  src?: string
  /** The query's parameter */
  param?: string
  /** The field's placeholder; label: by default */
  placeholder?: string
  /** The trigger's text, which names it */
  triggerLabel?: Child
  /** The trigger's look: default is an icon button on phones and a filled pill with its text from sm up; plain is its icon-less text at every width, with no fill, filling the box it is placed in, for a trigger inside a bar of your own */
  variant?: "default" | "plain"
  /** The note for a query with no results; %{query} stands for the query */
  empty?: Child
  /** The page-wide key that opens it: a letter or digit with a modifier, mod being ⌘ on Apple platforms and Ctrl elsewhere; nil drops it */
  shortcut?: string
  /** The dialog's id, for a page with two searches */
  id?: string
  /** Keeps the queries a person searched with on this device and offers them while the field is empty: true, or the localStorage key to keep them under ("lc-search:<id>" for true). Remove one entry or clear the group. */
  history?: false | true | string
  /** How many recent queries history: keeps */
  historyLimit?: number
  /** What history: keeps: the queries searched with, which a press searches again, or the results opened (each one's link, title and detail), which a press opens again */
  historyItems?: "queries" | "results"
  /** Opens as a dropdown from the trigger, or from the nearest element around it marked data-lc-search-anchor, instead of over the whole page: the field lands on that box, the results hang under it, and the page stays clear. Below sm it spans the screen at the box's top */
  anchored?: boolean
}

/** The props of LcSearchGroup. */
export type LcSearchGroupProps = ElementAttributes<"div"> & {
  /** The heading over its results */
  title: Child
  /** The results under the heading */
  children?: Child
}

/** The props of LcSearchResult. */
export type LcSearchResultProps = ElementAttributes<"a"> & {
  /** The result's main line */
  title: Child
  /** Where it goes */
  url: string
  /** Content in place of the title and the detail */
  children?: Child
  /** A line of detail under the title */
  detail?: Child
  /** A Heroicon in a badge before it */
  icon?: IconName
  /** Words the browser filter matches without showing them */
  keywords?: string
}

/** The props of LcSection. */
export type LcSectionProps = ElementAttributes<"section"> & {
  /** Its content, in a stack under the heading row */
  children?: Child
  /** The heading */
  title: Child
  /** The heading's level */
  level?: 2 | 1 | 3 | 4 | 5 | 6
  /** Content, or a callable, for the end of the heading row */
  actions?: Child
  /** Links the heading to the section's id:, for pages readers link into */
  anchor?: boolean
  /** The breakpoint from which the heading row shows, for content that explains itself on a phone; below it the heading stays for screen readers. nil shows it at every width */
  headerFrom?: "sm" | null
}

/** The props of LcSectionHeader. */
export type LcSectionHeaderProps = ElementAttributes<string> & {
  /** Its content, at either end */
  children?: Child
  /** The element */
  as?: string
}

/** The props of LcSelect. */
export type LcSelectProps = ElementAttributes<"span" | "select"> & {
  /** The options, as for options_for_select; or a block renders the <option>s */
  choices?: readonly unknown[] | Record<string, unknown>
  /** The <option>s, in place of choices */
  children?: Child
  /** The form field's name */
  name?: string
  /** The chosen value, among choices */
  value?: string | number
  /** A first option with no value, such as "Choose a plan" */
  prompt?: string
  /** true adds an empty first option; a string names it */
  includeBlank?: boolean | string
  /** The control's height */
  size?: "sm" | "md" | "lg"
  /** Attributes for the <select> beyond its id, aria: and its own (multiple:, disabled:, required:), which reach it as keywords, such as its data: or the rows of a list (size:); class: and the rest place the span */
  inputAttributes?: Attributes
}

/** The props of LcSelectTrigger. */
export type LcSelectTriggerProps = ElementAttributes<"button"> & {
  /** The value it shows, which truncates */
  value?: string | number
  /** Its content in place of the value, such as a flag and a code */
  children?: Child
  /** What the value is ("Currency"), so the name reads "Currency: EUR"; inside lc_field the field's label names it instead */
  label?: Child
  /** What opens: menu for a short list that applies at once (aria-expanded), dialog for a long or searchable one */
  popup: "menu" | "dialog"
  /** filled is the picker pill, for a toolbar, header or sheet; field reads as a form field; ghost has no fill until hovered or open, for a title or nav label */
  variant?: "filled" | "field" | "ghost"
  /** Height and padding */
  size?: "sm" | "md" | "lg"
  /** label is its own small type; subheading sets the value at the subheading size, for a trigger that is also the title of the sheet or page it sits in */
  text?: "label" | "subheading"
  /** Fills the width of its row */
  block?: boolean
  /** A leading Heroicon */
  icon?: IconName
  /** Set by a required lc_field's **field, which gives it aria-required: a button takes no required attribute */
  required?: boolean
  /** Marks a filter whose value is chosen, not its rest state (data-selected): a button takes no aria-selected, so the value itself says it */
  selected?: boolean
}

/** The props of LcSeparator. */
export type LcSeparatorProps = ElementAttributes<"div" | "hr"> & {
  /** Text centred on the line, such as "or"; nil draws only the line */
  label?: Child
  /** A line across the row, or a line between items in a row */
  orientation?: "horizontal" | "vertical"
  /** Its colour role: the line and its label in the tone's ink, such as primary above what's new */
  tone?: "default" | "primary" | "success" | "warning" | "destructive"
  /** Only draws the line, which assistive technology skips; by default it is a separator a screen reader announces */
  decorative?: boolean
}

/** The props of LcSheet. */
export type LcSheetProps = ElementAttributes<"dialog"> & {
  /** Its content, or a block that gets the builder and adds its parts */
  children?: Child
  /** Where a phone sheet rests: fit is its content's height, large fills the screen, %i[medium large] opens at half height and expands with a drag or a tap on the grabber. Use a full sheet (:large) for forms. Keep half sheets for buttons, lists and choices. Focusing a text field in a half sheet expands it to full height. Put actions needed while typing in the header. The keyboard can cover the footer. A heading between two buttons centres the title and aligns the actions with the content inset. A form directly after the header scrolls independently. For a smoother reveal, put data-lc-sheet-content on a plain wrapper around all the fields directly inside the form. Leave the wrapper free of transforms. Set enterkeyhint=done on a single-line input to dismiss the phone keyboard without submitting. If Chrome on Android pans the sheet when the keyboard opens, add interactive-widget=resizes-content to the existing viewport meta tag. This resizes the whole page, so check other fixed controls too. */
  detents?: "fit" | "large" | readonly ["medium", "large"]
  /** Draws the dialog's frame at lc_dialog's width from sm up; without it the frame is yours */
  size?: "sm" | "md" | "lg" | "xl" | null
  /** Opens it as it arrives: a sheet in a Turbo frame's response or a stream opens by itself, and once closed leaves a frame it is all the contents of */
  open?: boolean
  /** A drawer at every width: full height against the screen's start or end edge, sliding in from it, at lc_dialog's width (sm by default). It has no detents */
  edge?: "start" | "end" | null
  /** With open:, the address the page takes as the sheet arrives on a visit of its own: the page behind it, so a reload or a save's refresh shows that page. Loaded into a frame by a link, it leaves the address alone */
  pageUrl?: string
  /** With open:, closing leaves it where it arrived, frame and all, for its trigger to open again */
  keepInFrame?: boolean
}

/** The props of Close. */
export type LcSheetCloseProps = ElementAttributes<"button", never, "buttonAttributes" | "count" | "countLabel" | "elevated" | "icon" | "iconSize" | "shape" | "size" | "tone" | "tooltip" | "variant"> & Partial<LcIconButtonProps> & {
  /** Names the button, which closes the sheet */
  label: Child
}

/** The props of Header. */
export type LcSheetHeaderProps = ElementAttributes<"header"> & {
  /** Its content */
  children?: Child
}

/** The props of Footer. */
export type LcSheetFooterProps = ElementAttributes<"footer"> & {
  /** Its content */
  children?: Child
}

/** The props of LcSidebar. */
export type LcSidebarProps = ElementAttributes<"div"> & {
  /** The workspace beside the panel. Put data-lc-sidebar-toggle on a button here to open the panel. */
  children?: Child
  /** The root id. The panel adds -panel and the drawer adds -drawer. */
  id: string
  /** Accessible name for the panel and its drawer */
  label: string
  /** Your sidebar content. Put data-lc-sidebar-toggle on a button inside it to close the panel. Set its width with --lc-sidebar-width on the root. */
  panel: Child
  /** Below md (48rem by default), the same panel opens in a drawer at the start edge. Set false to keep the panel inline at every width. */
  drawer?: true | false
}

/** The props of LcSkeleton. */
export type LcSkeletonProps = ElementAttributes<"span"> & {
  /** line is a rounded bar, round a pill, circle a pill as wide as it is tall (an avatar); line and round are full width unless class: sizes them */
  shape?: "line" | "round" | "circle"
  /** How tall it is: a line of text by default; a number of --spacing steps (14 is 3.5rem), or sm, md or lg for the height of a control of that size, to stand where one will be */
  height?: number | "sm" | "md" | "lg" | null
}

/** The props of LcSkipLink. */
export type LcSkipLinkProps = ElementAttributes<"a"> & {
  /** The id it skips to; "#main" by default */
  target?: string
  /** Its text */
  label?: Child
}

/** The props of LcSnapSheet. */
export type LcSnapSheetProps = ElementAttributes<"div"> & {
  /** Its content, or a block that gets the builder and adds its parts */
  children?: Child
  /** The breakpoint from which it is a plain element in your own frame, or false for a sheet at every width */
  until?: "sm" | "md" | "lg" | false
  /** The heights it rests at, lowest first: the handle steps through them and a drag lands on the nearest. Focusing a text field opens the sheet to its highest rest unless the field is in a popover or modal dialog. It returns to the previous rest when the keyboard closes. A header with a heading and buttons uses the same centred title and inset as a modal sheet. */
  rests?: readonly ["peek", "half", "full"] | readonly ["peek", "full"] | readonly ["half", "full"]
  /** The rest it shows as the page loads; the lowest by default */
  snap?: "peek" | "half" | "full" | null
  /** Attributes for the handle; aria: { label: } names it */
  handleAttributes?: Attributes
}

/** The props of Body. */
export type LcSnapSheetBodyProps = Attributes & {
}

/** The props of LcSpinner. */
export type LcSpinnerProps = ElementAttributes<"span"> & {
  /** Its size */
  size?: "sm" | "md" | "lg"
  /** Announced with role="status"; nil hides the spinner, for one beside text that says what is loading */
  label?: Child
}

/** The props of LcSplit. */
export type LcSplitProps = ElementAttributes<string> & {
  /** The main column, then the aside */
  children?: Child
  /** The aside's width from lg: 16rem, 20rem or 24rem */
  aside?: "sm" | "md" | "lg"
  /** The element */
  as?: string
}

/** The props of LcSplitButton. */
export type LcSplitButtonProps = ElementAttributes<"div"> & {
  /** The action's text, or rendered HTML */
  label: Child
  /** The menu's lc_menu_option items */
  items?: Child
  /** The panel's id */
  id: string
  /** How the panel lines up along its trigger's edge; start and end follow the writing direction */
  align?: "end" | "start" | "center"
  /** Attributes for the panel, such as its width. class: and the rest land on the outer element: the host around the trigger and the panel, or the panel itself with trigger: false */
  panelAttributes?: Attributes
  /** Makes the action a link */
  href?: string
  /** Names the toggle and its menu */
  menuLabel?: Child
  /** As on lc_button */
  variant?: "primary" | "secondary" | "outline" | "ghost" | "glass" | "inset"
  /** As on lc_button */
  tone?: "default" | "destructive"
  /** As on lc_button */
  size?: "sm" | "md" | "lg"
  /** As on lc_button */
  layout?: "inline" | "stacked" | "adaptive"
  /** As on lc_button */
  elevated?: boolean
  /** As on lc_button */
  block?: boolean
  /** As on lc_button */
  icon?: IconName
  /** As on lc_button */
  iconPosition?: "start" | "end"
  /** Attributes for the action */
  actionAttributes?: Attributes
  /** Attributes for the toggle */
  toggleAttributes?: Attributes
}

/** The props of LcStack. */
export type LcStackProps = ElementAttributes<string> & {
  /** Its content, in a flex column; a child aligns with self-*, not justify-self-* */
  children?: Child
  /** The space between its children */
  gap?: "tight" | "related" | "heading" | "content" | "group" | "inset" | "section" | "region"
  /** The element, such as :section, :ul or :form, for layout that carries meaning */
  as?: string
}

/** The props of LcStepper. */
export type LcStepperProps = ElementAttributes<"ol"> & {
  /** Its content, or a block that gets the builder and adds its parts */
  children?: Child
  /** Names the list, such as "Sign-up progress" */
  label: Child
  /** The step the person is on, by its index from 0; the steps before it are done. Or pass value: */
  step?: number | null
  /** The step the person is on, by its value or title, in place of step: */
  value?: string | number
}

/** The props of Step. */
export type LcStepperStepProps = ElementAttributes<"li"> & {
  /** The step's name */
  title: Child
  /** What lc_stepper's value: calls it; its title by default */
  value?: string | number
  /** Links the step, such as a done step back to its page */
  href?: string
}

/** The props of LcSwatches. */
export type LcSwatchesProps = ElementAttributes<"div" | "label" | "input"> & {
  /** Names the group, "Avatar colour" */
  label: Child
  /** The radios' name */
  name: string
  /** The choices, each a name and its CSS colour; the name is its radio's accessible name */
  colors: Record<string, string>
  /** The colour that starts chosen */
  value?: string
  /** For a colour that needs one, the ink its avatar's initials take, by name */
  inks?: Record<string, string>
  /** Inside an lc_avatar_upload, the chosen colour fills its avatar (lc-avatar-upload#color) */
  avatarUpload?: boolean
}

/** The props of LcSwitch. */
export type LcSwitchProps = ElementAttributes<"label" | "input"> & {
  /** The label's text; nil renders the control in a label that is only its hit area, as on lc_checkbox, or with bare: only the input */
  label: Child
  /** The input's name */
  name?: string
  /** The input's value */
  value?: string | number
  /** Starts checked */
  checked?: boolean
  /** Submitted while unchecked, as Rails' check_box does; nil omits it */
  uncheckedValue?: string | null
  /** A line under the label that describes the control */
  hint?: Child
  /** As hint:, and marks the control invalid */
  error?: Child
  /** Attributes for the <input> beyond its id, aria: and its own (disabled:, required:, form:), which reach it as keywords, such as its data:; class: and the rest place the label */
  inputAttributes?: Attributes
  /** Renders only the <input role="switch">, for a row that is already the label, such as lc_list_row as: :label; label is nil, and class: and the rest land on the input, which the row's text names. No hint: or error: */
  bare?: boolean
}

/** The props of LcTable. */
export type LcTableProps = ElementAttributes<"div" | "table"> & {
  /** The table's rows, with the parts for sort links, row selection and the actions bar */
  children?: Child
  /** Names the scrolling region; or pass aria: { labelledby: } for a heading on the page */
  label?: Child
  /** false renders the bare table, for one that always fits */
  scroll?: true | false
  /** framed rounds the region that scrolls and draws a hairline around it, for a table on its own on the page */
  variant?: "default" | "framed"
  /** Its cells' padding: sm a step less, for a dense table, lg a step more; none keeps the cells' and drops the first and last columns' outer padding, so its text lines up with the text around it, as in a padded card */
  padding?: "md" | "sm" | "lg" | "none"
  /** Attributes for the <table>; class: and the rest land on the outer element: the selection's wrapper, else the region that scrolls, else the table */
  tableAttributes?: Attributes
  /** The query parameter a sort link sets to its column's key */
  sortParam?: string
  /** The query parameter a sort link sets to asc or desc */
  directionParam?: string
  /** The query parameter a sort link drops, so the new order starts on its first page; nil keeps it */
  pageParam?: string
  /** The name each row's checkbox submits its value under */
  selectName?: string
  /** Host settings for this render, overriding those supplied by connectHost */
  host?: Host
}

/** The props of Sort. */
export type LcTableSortProps = ElementAttributes<"th"> & {
  /** The column's heading */
  label: Child
  /** What the sort parameter says for this column */
  key: string
  /** Marks the column the page is sorted by when the request names no sort, in this direction */
  default?: "asc" | "desc" | null
  /** The order a press on the column asks for while it isn't the sort: desc for dates and amounts, newest or largest first */
  first?: "asc" | "desc"
  /** Sorts the column one way only: every press asks for this order, never the reverse */
  direction?: "asc" | "desc" | null
}

/** The props of SelectAll. */
export type LcTableSelectAllProps = ElementAttributes<"th"> & {
  /** How many rows match across every page: once every row shown is selected, the bar offers to select them all */
  matching?: number | null
  /** The hidden field the actions form sends, with the value true, while every matching row is selected */
  matchingName?: string
}

/** The props of Select. */
export type LcTableSelectProps = ElementAttributes<"td"> & {
  /** What the row's checkbox submits, such as the record's id */
  value: string | number
  /** Names the row's checkbox: "Select <label>" */
  label: Child
  /** Starts selected */
  checked?: boolean
}

/** The props of Actions. */
export type LcTableActionsProps = ElementAttributes<"form", "form_with"> & {
  /** Where the actions bar's form submits; a button's formaction: sends one elsewhere */
  url: string
  /** The submit buttons, each sending the selected rows' values */
  children?: Child
}

/** The props of LcTabs. */
export type LcTabsProps = ElementAttributes<"div"> & {
  /** Its content, or a block that gets the builder and adds its parts */
  children?: Child
  /** The id each tab's and panel's id starts from */
  id: string
  /** Names the tab list */
  label: Child
  /** The value (or label) of the tab shown first; the first by default */
  value?: string | number
  /** A query parameter that keeps the open tab in the page's address, rewritten as a tab is chosen (Back doesn't walk through tabs), so a form in a panel that redirects back, or a reload, lands on the same tab; the tab shown first is the one the address names, unless value: says otherwise */
  tabParam?: string
  /** Attributes for the tab list */
  listAttributes?: Attributes
}

/** The props of Panel. */
export type LcTabsPanelProps = ElementAttributes<"div"> & {
  /** The tab's text */
  label: Child
  /** The panel's content */
  children?: Child
  /** What lc_tabs' value: and lc-tabs:change call it; its label by default */
  value?: string | number
}

/** The props of LcTagInput. */
export type LcTagInputProps = ElementAttributes<"div" | "input"> & {
  /** The name every tag submits under, with [] added: "place[tags]" submits place[tags][] once per tag */
  name: string
  /** The tags it starts with */
  value?: readonly string[]
  /** Tags offered as the person types, from a native <datalist> */
  suggestions?: readonly string[]
  /** The most tags it takes; nil for no limit */
  max?: number | null
  /** Attributes for the text field beyond its id, aria: and its own (placeholder:, disabled:), which reach it as keywords, such as its data:; class: and the rest place the box that holds the tags and the field */
  inputAttributes?: Attributes
}

/** The props of LcText. */
export type LcTextProps = ElementAttributes<string> & {
  /** Its text; or pass a block */
  children?: Child
  /** Its type role */
  size?: "body" | "small" | "label" | "caption"
  /** Its colour role. default is --lc-text-ink, which an app sets on the text or around it for an ink of its own, such as an unknown value's. on_primary is for text on the primary fill, a little softer than a heading. A <strong> in muted text keeps the full ink */
  tone?: "default" | "muted" | "primary" | "success" | "warning" | "destructive" | "on_primary"
  /** The element, such as :span inside a row */
  as?: string
}

/** The props of LcTextarea. */
export type LcTextareaProps = ElementAttributes<"textarea"> & {
  /** Its text; or pass value: or a block */
  children?: Child
  /** The form field's name */
  name?: string
  /** The text, instead of content or a block */
  value?: string
  /** Grows with its text */
  autogrow?: boolean
  /** As on lc_input */
  focusOnLoad?: true | "initial" | null
  /** Shows how many characters it holds under the field, out of its maxlength: when it has one, and describes the field to a screen reader as it takes focus. The counter's span takes class: and the rest in place of the textarea */
  charCount?: boolean
}

/** The props of LcThemeScript. */
export type LcThemeScriptProps = ElementAttributes<"script"> & {
  /** The localStorage key that keeps the choice */
  storageKey?: string
  /** The choice your server saved, which wins over the browser's: system, light or dark */
  choice?: "system" | "light" | "dark" | null
  /** The choice of a person who has made none: system follows the device; light or dark never does until they choose system */
  default?: "system" | "light" | "dark"
  /** This page's theme whatever the choice, light or dark, through Turbo visits too (a light-only public page); nil follows the choice */
  force?: "light" | "dark" | null
  /** Dark Reader's dark mode (data-darkreader-scheme="dark" on <html>) turns the kit's dark theme on */
  darkReader?: boolean
  /** true takes the request's Content Security Policy nonce; a string is the nonce; false renders none */
  nonce?: boolean | string
}

/** The props of LcThemeSwitcher. */
export type LcThemeSwitcherProps = ElementAttributes<"div" | "button" | "nav", never, "align" | "as" | "buttonAttributes" | "checked" | "columns" | "count" | "countLabel" | "elevated" | "hint" | "icon" | "iconSize" | "id" | "label" | "layout" | "leading" | "name" | "panelAttributes" | "scroll" | "selection" | "shape" | "side" | "size" | "tone" | "tooltip" | "trigger" | "triggerAttributes" | "triggerSize" | "triggerVariant" | "value" | "variant"> & Partial<LcToggleGroupProps> & Partial<LcMenuProps> & Partial<LcMenuCheckboxProps> & Partial<LcIconButtonProps> & {
  /** Names the group; toggle and switch are named Dark theme by default */
  label?: Child
  /** The choice your server knows; without one the browser checks the stored choice */
  value?: "system" | "light" | "dark" | null
  /** Its radios' name, for a form of yours; numbered by default, so two switchers on a page stay two groups; the menu's id starts with it */
  name?: string
  /** Where a pick is also saved: the choice goes to it as a PATCH of theme=<choice>, with the CSRF token when the page has one, for an app that keeps the theme in a cookie or its server prefs because its anonymous HTML is cached; a failure shows the request toast */
  persistUrl?: string
  /** segmented shows the three choices; menu is one icon button, the choice's icon, that opens them as a menu; toggle is one icon button, pressed while the page is dark, that flips light and dark; switch is a menu item (in an lc_menu) that does the same */
  variant?: "segmented" | "menu" | "toggle" | "switch"
  /** Shows each choice as its icon, its label kept for assistive technology */
  iconOnly?: boolean
}

/** The props of LcThemeColorMetaTag. */
export type LcThemeColorMetaTagProps = ElementAttributes<"meta"> & {
  /** The colour the browser's bars take before the script reads the page's background */
  content?: string
}

/** The props of LcToast. */
export type LcToastProps = ElementAttributes<"div"> & {
  /** What it says: its text; elements and an Action follow it */
  children?: Child
  /** Its colour role and icon, as on lc_alert; success for an action that went through */
  tone?: "default" | "primary" | "success" | "warning" | "destructive"
  /** Milliseconds it stays; by default 5 to 10 seconds by its length, and 0 (until closed) when destructive */
  timeout?: number
  /** Adds a close button, which a toast that stays always has */
  dismissible?: boolean
  /** A path that reverses the action: an Undo button after the message submits to it through the host. The toast stays 10 seconds and closes only by its buttons */
  undo?: string
  /** Holds the toast in a template until the page refresh the same response asks for renders (or 2 seconds, if none comes), so it lands with the change it names; it keeps its place through that refresh's morph. Give it an id: to choose the one it is kept by */
  afterRefresh?: boolean
  /** The HTTP method of the undo request */
  undoMethod?: "post" | "patch" | "put" | "delete"
  /** Parameters the undo request sends, as button_to's params: (a list becomes name[] fields, such as ids: [3, 4]) */
  undoParams?: Attributes
}

/** The props of Action. */
export type LcToastActionProps = ElementAttributes<"span"> & {
  /** Its content */
  children?: Child
}

/** The props of LcToastRegion. */
export type LcToastRegionProps = ElementAttributes<"div"> & {
  /** Toasts to show on load */
  children?: Child
  /** The edge toasts stack at */
  placement?: "bottom_end" | "bottom_center" | "top_end" | "top_center"
  /** The edge below the sm breakpoint; placement: by default */
  mobilePlacement?: "bottom_end" | "bottom_center" | "top_end" | "top_center" | null
  /** The look of every toast it shows, the kit's request toasts too: glass is the frosted pill; inverted is smoked glass, dark on a light page and a raised light step on a dark one, the polarity of a tooltip */
  variant?: "glass" | "inverted"
  /** With more than one toast, the older ones collapse behind the newest and fan out to the column on hover, on focus within and on a tap, and their clocks wait meanwhile; toasts then no longer replace each other */
  stack?: boolean
  /** Reports a Turbo request that fails (a toast with Retry, the screen kept as it was), one that outlasts its timeout, an expired session, an answer too large to send, a 429 or a 503 with Retry-After (the toast says how long to wait), an error page that isn't the app's own, and the browser going offline; a frame answered without the frame visits the page it got */
  requests?: boolean
}

/** The props of LcToc. */
export type LcTocProps = ElementAttributes<"nav"> & {
  /** Its content, or a block that gets the builder and adds its parts */
  children?: Child
  /** Names the navigation */
  label?: Child
  /** vertical is a column of links along a rule, with a bar that slides up and down; horizontal is one row of links, as section tabs, with an underline that slides sideways and a row that scrolls to keep the current link in view */
  orientation?: "vertical" | "horizontal"
  /** Rendered HTML, such as Markdown output, whose headings with an id it lists; or a block */
  headings?: Child
  /** The heading levels headings: lists, the deeper ones nested */
  levels?: readonly [number, number]
  /** A CSS selector for the element that scrolls the sections, when the page doesn't: the nearest element around them that matches it and scrolls, so "#sheet-body, #panel" follows whichever scrolls at the reader's width */
  scroller?: string
  /** Attributes for the list, such as an id a Turbo stream appends links to */
  listAttributes?: Attributes
}

/** The props of Link. */
export type LcTocLinkProps = ElementAttributes<"a"> & {
  /** The entry's text, or content of your own */
  children: Child
  /** An in-page anchor, such as "#usage" */
  url?: string
  /** Nests the entry under the one above it */
  indent?: boolean
}

/** The props of LcToggle. */
export type LcToggleProps = ElementAttributes<"button" | "a"> & {
  /** Its text; or pass a block */
  label?: Child
  /** Its content, instead of a label */
  children?: Child
  /** Starts on; aria: { pressed: } instead means the caller owns the state and the toggle drops its controller. On lc_toggle_to, whether the server's state is on */
  pressed?: boolean
  /** A quiet outline by default. Use filled for a tint or dashed for an optional choice. Selected chips show a check unless they already have an icon or avatar. */
  variant?: "outline" | "filled" | "dashed"
  /** Height and padding */
  size?: "md" | "sm" | "lg"
  /** Makes it a link */
  href?: string
  /** On a link: true for aria-current="true", :page for the page the reader is on */
  current?: true | false | "page" | null
  /** A leading icon: a Heroicon name, or your own markup such as an emoji */
  icon?: IconName
  /** A square of just the icon; the label stays its accessible name */
  iconOnly?: boolean
  /** Text that describes it, or true to echo the label, as on lc_icon_button; the lc-tooltip span around it is then its outer element, which class: and the other attributes land on */
  tooltip?: Child
  /** Attributes for the toggle's own button (or link), such as its id:, aria:, data: or disabled:; they join the rest without tooltip: */
  buttonAttributes?: Attributes
}

/** The props of LcToggleTo. */
export type LcToggleToProps = ElementAttributes<"button", "button_to"> & {
  /** Its text; or pass a block */
  label?: Child
  /** Where its form submits, as for button_to; with a block it is the first argument */
  url: string
  /** Its content, instead of a label */
  children?: Child
  /** Starts on; aria: { pressed: } instead means the caller owns the state and the toggle drops its controller. On lc_toggle_to, whether the server's state is on */
  pressed?: boolean
  /** A quiet outline by default. Use filled for a tint or dashed for an optional choice. Selected chips show a check unless they already have an icon or avatar. */
  variant?: "outline" | "filled" | "dashed"
  /** Height and padding */
  size?: "md" | "sm" | "lg"
  /** Attributes for button_to's form */
  formAttributes?: Attributes
  /** A leading icon: a Heroicon name, or your own markup such as an emoji */
  icon?: IconName
  /** A square of just the icon; the label stays its accessible name */
  iconOnly?: boolean
  /** Text that describes it, or true to echo the label, as on lc_icon_button; the lc-tooltip span around it is then its outer element, which class: and the other attributes land on */
  tooltip?: Child
  /** Attributes for the toggle's own button (or link), such as its id:, aria:, data: or disabled:; they join the rest without tooltip: */
  buttonAttributes?: Attributes
}

/** The props of LcToggleGroup. */
export type LcToggleGroupProps = ElementAttributes<"div" | "nav"> & {
  /** Its items */
  children?: Child
  /** Names the group */
  label: Child
  /** Makes its items native radios inside labels, which bring their own arrows, form value and reset */
  name?: string
  /** kit has the group keep its own choice (arrows, a click, Space on the checked one); app leaves it to your controller: the items are buttons carrying aria-checked as rendered, which your controller moves, with no lc-selection on the group */
  selection?: "kit" | "app"
  /** The selected item's value; a button group without one starts with nothing selected */
  value?: string | number
  /** :nav makes its items links, the current one marked with aria-current */
  as?: "div" | "nav"
  /** Use segmented for a single track with a sliding selection. Use pills for outlined choices that wrap and mark the chosen text with a check. */
  variant?: "segmented" | "pills"
  /** Sizes pills */
  size?: "md" | "sm" | "lg"
  /** Shapes a segmented track: stacked puts each icon over its label, adaptive fills the width and stacks only while the group is narrow, grid fills the width in rows of columns: items whose labels may wrap */
  layout?: "inline" | "stacked" | "adaptive" | "grid"
  /** With layout: :grid, the items in a row, 2 to 6 */
  columns?: 2 | 3 | 4 | 5 | 6 | null
  /** true keeps one row that scrolls sideways, its edges fading; pills also take :narrow, which scrolls only while the nearest container is narrow (a container query, so an ancestor must be a container, such as @container) */
  scroll?: false | true | "narrow"
}

/** The props of LcToggleGroupItem. */
export type LcToggleGroupItemProps = ElementAttributes<"a" | "label" | "button"> & {
  /** Its text; or pass a block */
  label?: Child
  /** Its content, instead of a label */
  children?: Child
  /** In a named or button group: its value; the label by default */
  value?: string | number
  /** In a button group: starts selected; by default it is selected when its value is the group's */
  selected?: true | false | null
  /** In a named group: starts checked; by default it is checked when its value is the group's */
  checked?: true | false | null
  /** In a nav group: where it links */
  href?: string
  /** In a nav group: as on lc_toggle */
  current?: true | false | "page" | null
  /** As on lc_toggle */
  icon?: IconName
  /** As on lc_toggle */
  iconOnly?: boolean
  /** In a named group: attributes for the radio */
  inputAttributes?: Attributes
}

/** The props of LcTooltip. */
export type LcTooltipProps = ElementAttributes<"span"> & {
  /** The hint */
  text: Child
  /** Renders the trigger with the attributes it yields */
  children?: Child | ((wiring: Attributes) => Child)
  /** Points the trigger's aria-describedby at the tooltip, for text that adds to the trigger's name; leave it out when it repeats the name */
  describes?: boolean
  /** The tooltip's id; a random one by default, unique across Turbo renders */
  id?: string
  /** Which side of the trigger it shows on */
  side?: "top" | "bottom"
}

/** The props of LcViewTransitionMetaTag. */
export type LcViewTransitionMetaTagProps = ElementAttributes<"meta"> & {
  /** Runs a transition on every visit, a crossfade of the whole page where nothing is named; by default a visit from a page with nothing named on screen swaps it plainly */
  crossfade?: boolean
}
