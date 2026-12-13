// Written by bin/spec from spec/ and config/locales: do not edit.
import type { Attributes, Child, ElementAttributes } from "../spec.ts"
import type { IconName } from "./icons.ts"

/** The options and attributes of lc_alert. */
export type AlertProps = ElementAttributes<"div"> & {
  /** What it says; a block adds content below it */
  message?: Child
  /** A bold first line above the message */
  title?: Child
  /** Its colour role and icon: default is a note in the text's own colour; destructive, for an error, is role="alert", announced at once, the others role="status" */
  tone?: "default" | "primary" | "success" | "warning" | "destructive"
}

/** The options and attributes of actions. */
export type AlertActionsPartProps = ElementAttributes<"div"> & {
}

/** The options and attributes of lc_app_header. */
export type AppHeaderProps = ElementAttributes<"header"> & {
  /** The scrolled bar's look: glass for a bar as wide as the page, bar for one narrower, which reads as a floating pill */
  variant?: "thick" | "bar"
  /** Attributes for the bar, such as a max width */
  bar_attributes?: Attributes
  /** Names it for a view transition while one runs, so it stays put as the page changes; a named element is a backdrop root, so the name applies only then */
  transition_name?: string
}

/** The options and attributes of nav. */
export type AppHeaderNavPartProps = ElementAttributes<"nav", never, "current_path" | "dock_until" | "equal" | "indicator" | "label" | "orientation" | "scroll" | "size" | "size_until" | "slide" | "transition_name"> & Partial<NavListProps> & {
}

/** The options and attributes of start. */
export type AppHeaderStartPartProps = ElementAttributes<"div"> & {
}

/** The options and attributes of actions. */
export type AppHeaderActionsPartProps = ElementAttributes<"div"> & {
}

/** The options and attributes of lc_avatar. */
export type AvatarProps = ElementAttributes<"span" | "button"> & {
  /** The person's name: the accessible name, and where the initials come from */
  name?: string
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
  image_attributes?: Attributes
}

/** The options and attributes of lc_avatar_badge. */
export type AvatarBadgeProps = ElementAttributes<"span" | "button" | "label"> & {
  /** A Heroicon name */
  icon: IconName
  /** Names it; a control needs one, and a mark without one is hidden */
  label?: Child
  /** span is a mark; button and label are 44px controls, and a label needs for: and shows the ring while the hidden input after it has focus */
  as?: "span" | "button" | "label"
  /** sm for a mark, md for a control */
  size?: "sm" | "md" | null
}

/** The options and attributes of lc_avatar_stack. */
export type AvatarStackProps = ElementAttributes<"span"> & {
  /** Pins its avatars to one size: a name or any step of the spacing scale */
  size?: "xs" | "sm" | "md" | "lg" | number
  /** sm tucks each avatar further under the one before and drops the row's padding, for a stack in a line of text */
  overlap?: "md" | "sm"
  /** Names the group ("Alex, Sam and Jamie") */
  label?: Child
  /** Attributes for the inner row that overlaps the avatars, such as a controller target */
  row_attributes?: Attributes
}

/** The options and attributes of lc_avatar_upload. */
export type AvatarUploadProps = ElementAttributes<"div"> & {
  /** The file input's name, such as "user[avatar]"; form.avatar_upload passes the attribute's */
  name: string
  /** The name the avatar stands for: its initials and its accessible name */
  person?: unknown
  /** The photo it has now */
  src?: string
  /** The avatar's initials, which otherwise come from person:, as on lc_avatar */
  initials?: string
  /** The avatar's fill under the initials, as on lc_avatar, such as the member's colour */
  color?: string
  /** Attributes for the avatar, such as a style that sets --lc-avatar-color for a light colour */
  avatar_attributes?: Attributes
  /** button: a button beside the avatar picks a photo, and one removes it; icon: a camera icon on the avatar's corner, named by label:, picks one, and opens a menu of Change and Remove while there is a photo and remove:; false: no trigger, for your own <label for> the input or an element inside with data-action="lc-avatar-upload#choose" */
  trigger?: "button" | "icon" | false
  /** The text of the button that picks a photo, which names the file input */
  label?: Child
  /** The name of a checkbox that asks the server to remove the photo, such as "user[remove_avatar]"; shown while there is one */
  remove?: unknown
  /** A question the icon's menu's Remove asks first, in the kit's confirm dialog, such as "Remove your photo?" */
  remove_confirm?: unknown
  /** The id of a text field, such as the name field, whose value the initials follow as it is typed */
  initials_from?: unknown
  /** The file types it takes */
  accept?: unknown
  /** The width and height of the cropped image it uploads, in pixels; a smaller photo is never scaled up */
  crop_size?: number
  /** Adds quarter turns and a straighten slider to the crop */
  rotate?: boolean
  /** The avatar's size, as on lc_avatar */
  size?: "xs" | "sm" | "md" | "lg" | "xl" | "2xl" | number
  /** As on lc_field; marks the input invalid */
  error?: Child
  /** Disables picking and removing */
  disabled?: boolean
  /** Attributes for the file input, such as direct_upload: true */
  input_attributes?: Attributes
}

/** The options and attributes of lc_badge. */
export type BadgeProps = ElementAttributes<"span"> & {
  /** Its colour role */
  tone?: "default" | "primary" | "success" | "warning" | "destructive"
  /** Its corners: square keeps the kit's small radius, round is a pill */
  shape?: "square" | "round"
}

/** The options and attributes of lc_breadcrumb. */
export type BreadcrumbProps = ElementAttributes<"nav"> & {
  /** The trail, as [label, url] pairs; the last is the current page and needs no URL */
  items: Child
  /** Names the navigation */
  label?: Child
}

/** The options and attributes of lc_button. */
export type ButtonProps = ElementAttributes<"button"> & {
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
  icon_position?: "start" | "end"
  /** Disables it and marks it busy (aria-busy): it keeps its look, and a spinner turns over its content, as on the submit button of a form that is sending */
  busy?: boolean
  /** The moment it can be pressed, a Time from your server, so a reload keeps the wait: until then it is aria-disabled and counts down, and once it can be pressed a screen reader hears so */
  available_at?: Date
  /** What it says while it waits, %{seconds} standing for the seconds left and %{time} for them as m:ss (1:30); "<content> in %{seconds} s" by default, and "<content> in %{time}" for a wait of a minute or more */
  waiting_label?: string
}

/** The options and attributes of lc_button_link_to. */
export type ButtonLinkToProps = ElementAttributes<"a"> & {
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
  icon_position?: "start" | "end"
}

/** The options and attributes of lc_button_to. */
export type ButtonToProps = ElementAttributes<"button", "button_to"> & {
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
  icon_position?: "start" | "end"
  /** Attributes for button_to's form, which the kit gives display: contents */
  form_attributes?: Attributes
  /** The moment it can be pressed, a Time from your server, so a reload keeps the wait: until then it is aria-disabled and counts down, and once it can be pressed a screen reader hears so */
  available_at?: Date
  /** What it says while it waits, %{seconds} standing for the seconds left and %{time} for them as m:ss (1:30); "<content> in %{seconds} s" by default, and "<content> in %{time}" for a wait of a minute or more */
  waiting_label?: string
}

/** The options and attributes of lc_card. */
export type CardProps = ElementAttributes<string> & {
  /** Its padding, and the gap between its children: md is --lc-card-padding (the theme's --spacing-inset by default), sm a step less and lg a step more, for a card that holds one roomy block; none drops the padding, the gap and the border and clips to the corners, so rows meet the edge */
  padding?: "md" | "sm" | "lg" | "none"
  /** destructive tints the edge, for a danger zone */
  tone?: "default" | "destructive"
  /** page fills it with the page's colour, for a card on a muted band; its tiles and fields then take the page's fills; interactive is a card that is one link or button, which fills, takes a shadow and lifts under the pointer and while it has data-hovered */
  variant?: "default" | "page" | "interactive"
  /** The element */
  as?: string
}

/** The options and attributes of lc_carousel. */
export type CarouselProps = ElementAttributes<"section"> & {
  /** Names the carousel, such as "Photos of Sagyo Cafe" */
  label: Child
  /** The slide it opens at, counting from 0 */
  start?: number
  /** A dot per slide between previous and next */
  dots?: true | false
  /** Names the previous button */
  previous_label?: Child
  /** Names the next button */
  next_label?: Child
  /** Names each slide by its place, and is what the status reads out; %{index} and %{count} stand for the slide and the number of slides */
  position_label?: Child
  /** Shows where the reader is, such as 2 / 5, between previous and next */
  counter?: boolean
  /** Attributes for the row that scrolls */
  viewport_attributes?: Attributes
}

/** The options and attributes of slide. */
export type CarouselSlidePartProps = ElementAttributes<"div"> & {
}

/** The options and attributes of lc_checkbox. */
export type CheckboxProps = ElementAttributes<"label" | "input"> & {
  /** The label's text; nil renders the control in a label that is only its hit area, which then needs aria: { label: } */
  label: Child
  /** The input's name */
  name?: string
  /** The input's value */
  value?: unknown
  /** Starts checked */
  checked?: boolean
  /** Submitted while unchecked, as Rails' check_box does; nil omits it */
  unchecked_value?: unknown
  /** A line under the label that describes the control */
  hint?: Child
  /** As hint:, and marks the control invalid */
  error?: Child
  /** Attributes for the <input> beyond its id, aria: and its own (disabled:, required:, form:), which reach it as keywords, such as its data:; class: and the rest place the label */
  input_attributes?: Attributes
  /** card draws the whole label as a selectable tile, for plan or theme pickers; a block adds content under the label */
  variant?: "default" | "card"
  /** round is a 22px circle, for rows you include or select */
  shape?: "square" | "round"
}

/** The options and attributes of lc_choice_group. */
export type ChoiceGroupProps = ElementAttributes<"fieldset", never, "error" | "hint" | "id" | "legend" | "size" | "skip_if"> & Partial<FieldsetProps> & {
  /** Names the group; the rest is lc_fieldset's */
  legend: Child
  /** The choices side by side, 2 to 4 to a row from the sm breakpoint; stacked by default */
  columns?: 2 | 3 | 4 | null
}

/** The options and attributes of lc_collapsible. */
export type CollapsibleProps = ElementAttributes<"details"> & {
  /** The summary; or a summary part renders your own */
  title?: Child
  /** Starts open */
  open?: boolean
  /** card sits on a card's surface; plain drops it, for a collapsible inside a card or a list */
  variant?: "card" | "plain"
  /** marker is the browser's triangle; chevron a chevron that turns, at the row's end with a title; none, for a summary that shows its state itself */
  indicator?: "marker" | "chevron" | "none"
  /** Which end of the summary the chevron sits at: end, turning down to up, or start, before the title, pointing along the line and turning down as it opens */
  indicator_position?: "end" | "start"
  /** Attributes for the <summary>, such as a class that lays it out */
  summary_attributes?: Attributes
  /** Names an accordion: of the collapsibles that share a group, one is open at a time (the <details name>) */
  group?: unknown
}

/** The options and attributes of summary. */
export type CollapsibleSummaryPartProps = ElementAttributes<"summary"> & {
}

/** The options and attributes of lc_columns. */
export type ColumnsProps = ElementAttributes<string> & {
  /** 2 from lg, or 3 from xl (2 from md) */
  count?: 2 | 3
  /** The element */
  as?: string
}

/** The options and attributes of lc_combobox. */
export type ComboboxProps = ElementAttributes<"div" | "input"> & {
  /** The text field's id; its listbox, panel and results take it as their prefix */
  id: string
  /** The form field's name, which the chosen option's value is sent under; multiple: adds [] */
  name?: string
  /** Names the field and its options; inside lc_field, with the field's id, the field's label does */
  label?: Child
  /** Options filtered in the browser: strings, [label, value], or [label, value, { detail:, keywords:, leading:, data: }], where data: and other attributes reach the option. Without JavaScript they are a native select */
  choices?: unknown
  /** The URL the field loads its options from as the person types, with the text in param:, answered with lc_combobox_results */
  src?: string
  /** The text's query parameter */
  param?: unknown
  /** The chosen value, or a list with multiple:. With src: the field can't look up its label: pass [label, value], or a list of them */
  value?: unknown
  /** The field's placeholder */
  placeholder?: string
  /** Keeps text that matches no option, and sends it as the value */
  free_text?: boolean
  /** Chooses several, shown as chips that each remove */
  multiple?: boolean
  /** The note when nothing matches; %{query} stands for the text */
  empty?: Child
  /** A leading Heroicon */
  icon?: IconName
  /** The field's height */
  size?: "sm" | "md" | "lg"
  /** Attributes for the text field beyond its aria: and its own (required:, disabled:, autofocus:), which reach it as keywords, such as its data:; class: and the rest place the root */
  input_attributes?: Attributes
}

/** The options and attributes of lc_combobox_option. */
export type ComboboxOptionProps = ElementAttributes<"div"> & {
  /** Its text, which the field shows once it is chosen */
  label: Child
  /** What the form sends; the label by default */
  value?: unknown
  /** A line under the label */
  detail?: Child
  /** Words the browser filter matches without showing them */
  keywords?: unknown
  /** Content before the label, such as an avatar, hidden from assistive technology so the label stays the name */
  leading?: Child
  /** Marks it chosen (aria-selected); lc_combobox marks the options its value names itself */
  selected?: boolean
}

/** The options and attributes of lc_combobox_results. */
export type ComboboxResultsProps = ElementAttributes<"turbo-frame"> & {
  /** The combobox's id; by default the frame the request names in its Turbo-Frame header */
  id?: string
}

/** The options and attributes of lc_confirm_dialog. */
export type ConfirmDialogProps = ElementAttributes<"dialog"> & {
}

/** The options and attributes of lc_container. */
export type ContainerProps = ElementAttributes<string> & {
  /** page pads its sides with the gutter or the safe-area inset, whichever is wider; reading and form are narrower measures */
  size?: "page" | "reading" | "form"
  /** The element */
  as?: string
}

/** The options and attributes of lc_copy_button. */
export type CopyButtonProps = ElementAttributes<"span"> & {
  /** Its text; "Copy" by default, "Share" with share: */
  label?: Child
  /** The text it copies */
  value?: unknown
  /** The id of the element whose text it copies, instead of value: */
  source?: unknown
  /** { title:, text:, url: } for the device's share sheet, where the browser has one; elsewhere it copies value:, which is url: or text: by default */
  share?: unknown
  /** What it says once copied */
  copied_label?: Child
  /** What a screen reader hears once copied, such as "Link copied"; copied_label: by default. The button holds the width of its longest label, so a long status here keeps it narrow */
  copied_status?: unknown
  /** What it says when copying failed */
  error_label?: Child
  /** Milliseconds before it reads as before */
  reset_after?: number
  /** true for an icon button, ghost unless variant: says otherwise; the label stays its name */
  icon_only?: boolean
  /** Shows only the icon, as a square button, below this breakpoint, where icon_only: does at every width; the label stays its name */
  icon_only_until?: "sm" | "md" | "lg" | null
  /** The Heroicon it rests on; document-duplicate to copy, arrow-up-on-square to share */
  icon?: IconName
  /** Fills the width of its row */
  block?: boolean
  /** Shows its label in every state, the icon alone saying copied or failed and the status saying it in words, so the button keeps its label's width */
  keep_label?: boolean
  /** As on lc_button; secondary, or ghost with icon_only: */
  variant?: "primary" | "secondary" | "outline" | "ghost" | "glass" | "inset" | null
  /** As on lc_button */
  size?: "sm" | "md" | "lg"
  /** Attributes for the <button> inside, such as disabled: or form:; class: and the rest land on the root around it and the fallback field */
  button_attributes?: Attributes
}

/** The options and attributes of lc_description_list. */
export type DescriptionListProps = ElementAttributes<"dl"> & {
}

/** The options and attributes of item. */
export type DescriptionListItemPartProps = Attributes & {
  /** The term */
  term: Child
  /** Its detail; or pass a block */
  detail?: Child
}

/** The options and attributes of lc_dialog. */
export type DialogProps = ElementAttributes<"dialog"> & {
  /** The dialog's id */
  id: string
  /** The heading that names it */
  title: Child
  /** A line under the title that describes it */
  description?: unknown
  /** Names the trigger; needed unless trigger: false or a trigger part renders your own */
  label?: Child
  /** button (the label), icon (an icon button named by the label), rendered HTML for the icon button's content, or false for the dialog alone. Any element with data-lc-dialog-open="<id>" opens it too, and openDialog does */
  trigger?: "button" | "icon" | false | Child
  /** The trigger's lc_button variant. Without one the button trigger is secondary and the icon trigger is quiet, a ghost whose icon grows when it is hovered, focused or open; with one the icon trigger takes that variant's fill */
  trigger_variant?: "primary" | "secondary" | "outline" | "ghost" | "glass" | "inset" | null
  /** The trigger's size */
  trigger_size?: "sm" | "md" | "lg"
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
  page_url?: unknown
  /** With open:, closing leaves it where it arrived, as on lc_sheet */
  keep_in_frame?: boolean
  /** Names the ✕ */
  close_label?: Child
  /** The edge of the control that opened a context or anchored dialog that it opens from, as on lc_popover: bottom opens it below, top above, and it flips where there is no room. Without side: and align: it grows upward from the control's bottom end corner */
  side?: "bottom" | "top" | null
  /** How a context or anchored dialog lines up along that edge, as on lc_popover; start and end follow the writing direction */
  align?: "end" | "start" | "center" | null
  /** center puts the title and description in the middle of the header from sm up, the ✕ kept in the corner; phones centre them already */
  title_align?: "start" | "center"
  /** Attributes for the default trigger */
  trigger_attributes?: Attributes
}

/** The options and attributes of close. */
export type DialogClosePartProps = ElementAttributes<"button", never, "available_at" | "block" | "busy" | "elevated" | "icon" | "icon_position" | "layout" | "size" | "tone" | "variant" | "waiting_label"> & Partial<ButtonProps> & {
  /** The button's text; "Cancel" by default */
  label?: Child
}

/** The options and attributes of footer. */
export type DialogFooterPartProps = ElementAttributes<"div"> & {
}

/** The options and attributes of lc_dock. */
export type DockProps = ElementAttributes<"div"> & {
  /** The breakpoint from which it hides, or false for a dock at every width */
  until?: "sm" | "md" | "lg" | false
  /** Names it for a view transition while one runs (see lc_app_header) */
  transition_name?: string
}

/** The options and attributes of menu. */
export type DockMenuPartProps = ElementAttributes<"div"> & {
  /** Names the button and its menu */
  label: Child
  /** The button's Heroicon */
  icon?: IconName
  /** The menu's id; made from the label by default */
  id?: string
}

/** The options and attributes of action. */
export type DockActionPartProps = ElementAttributes<"button" | "a"> & {
  /** Names the button, or the action */
  label: Child
  /** Its Heroicon */
  icon: IconName
  /** Makes it a link */
  href?: string
}

/** The options and attributes of menu_action. */
export type DockMenuActionPartProps = ElementAttributes<"button" | "a"> & {
  /** Names the button, or the action */
  label: Child
  /** Its Heroicon */
  icon: IconName
  /** Makes it a link */
  href?: string
  /** Fills the main action */
  primary?: boolean
}

/** The options and attributes of nav. */
export type DockNavPartProps = ElementAttributes<"nav", never, "current_path" | "dock_until" | "equal" | "indicator" | "label" | "orientation" | "scroll" | "size" | "size_until" | "slide" | "transition_name"> & Partial<NavListProps> & {
}

/** The options and attributes of lc_docs_shell. */
export type DocsShellProps = ElementAttributes<"div"> & {
  /** The sidebar, usually lc_nav_list; below lg it fills a menu above the page */
  navigation: unknown
  /** The column beside the page from xl, usually lc_toc; it stacks whatever you pass, such as a toc above a list of related pages */
  contents?: unknown
  /** Names the menu that holds the navigation below lg */
  menu_label?: Child
  /** Names the sidebar */
  sidebar_label?: Child
  /** Attributes for the <main>, such as a max width for a reading page */
  main_attributes?: Attributes
}

/** The options and attributes of lc_emoji_picker. */
export type EmojiPickerProps = ElementAttributes<"div"> & {
  /** The form field's name */
  name: string
  /** Names the group and the panel */
  label: Child
  /** The chosen emoji; with none, and no quick choices, the field is blank until one is picked */
  value?: unknown
  /** A few choices shown as they are, native radios that work without JavaScript */
  quick?: unknown
  /** Emoji used lately */
  recent?: unknown
  /** Remembers recent emoji in the browser under this name */
  recent_scope?: unknown
  /** Submits the form on a choice */
  auto_submit?: boolean
  /** lg widens the panel */
  size?: "md" | "lg"
  /** Your own copy of the catalog; the engine serves one by default */
  catalog_url?: unknown
  /** Attributes for the button that opens the panel */
  trigger_attributes?: Attributes
  /** Attributes for the panel */
  panel_attributes?: Attributes
}

/** The options and attributes of lc_empty_state. */
export type EmptyStateProps = ElementAttributes<"div"> & {
  /** The heading */
  title?: Child
  /** A line of muted text under it */
  text?: Child
  /** A Heroicon in a round badge above */
  icon?: IconName
  /** Your own markup above in place of icon:, such as an illustration or a mascot */
  media?: unknown
  /** The heading's level */
  level?: 2 | 1 | 3 | 4 | 5 | 6
  /** Its padding: lg is a section's, md the page's inset all round, for one that sits in a list, none for one inside a container that pads */
  padding?: "lg" | "md" | "none"
  /** card puts it on an lc_card, which class: and the other attributes then land on */
  variant?: "plain" | "card"
}

/** The options and attributes of lc_error_summary. */
export type ErrorSummaryProps = ElementAttributes<"div"> & {
  /** A list of [message, control_id], a model's errors, or plain messages */
  errors: Child
  /** The alert's title */
  title?: Child
}

/** The options and attributes of lc_field. */
export type FieldProps = ElementAttributes<"div"> & {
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

/** The options and attributes of lc_fieldset. */
export type FieldsetProps = ElementAttributes<"fieldset"> & {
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
  skip_if?: unknown
}

/** The options and attributes of lc_file_drop. */
export type FileDropProps = ElementAttributes<"label"> & {
  /** Builds the input; a block renders your own instead (form.file_drop passes the form's), which must have class lc-sr-only */
  name?: string
  /** The zone's heading, which names the input */
  title: Child
  /** A line under the title */
  hint?: Child
  /** A decorative button's text inside the label, which already names the input */
  button?: unknown
  /** The badge's Heroicon */
  icon?: IconName
  /** The file types it takes */
  accept?: unknown
  /** Takes several files */
  multiple?: boolean
  /** The most one file may weigh, in bytes (10.megabytes); a larger one is refused with a message beside the list */
  max_bytes?: number | null
  /** The most the files may weigh together, in bytes; a file that would pass it is refused */
  max_total?: number | null
  /** Shrinks a picked image to this longest side in pixels in the browser, which also leaves out the camera's EXIF (its position and device): JPEG, or PNG for a transparent one. A GIF, an SVG or an image the browser can't open goes as it is */
  max_edge?: number | null
  /** Shows a thumbnail of each picked image in the list */
  preview?: boolean
  /** Marks the input invalid and shows under the zone */
  error?: Child
  /** Disables the input */
  disabled?: boolean
  /** Attributes for the input name: builds */
  input_attributes?: Attributes
}

/** The options and attributes of lc_form_with. */
export type FormWithProps = ElementAttributes<"form", "form_with"> & {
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
  warn_unsaved?: false | true | string
  /** Keeps what a person types in the tab's session storage and puts it back after Back or a reload, until the form saves; never a password or a file */
  draft?: boolean
  /** Submits it through Turbo as a field changes: true, or the milliseconds to wait after the last key (300 by default). A change waits for the request in flight. :change sends a text field only once it has changed (it lost focus, or Enter), never while typing; :connect sends the form once as it arrives, not when Back brings it back */
  auto_submit?: false | true | number | "change" | "connect"
  /** Attributes to set as it submits and put back if it fails, { selector => { attribute => value } }; :scope is the form, nil removes. A second submit waits */
  optimistic?: unknown
}

/** The options and attributes of lc_form_steps. */
export type FormStepsProps = ElementAttributes<"div"> & {
  /** The id each step's fieldset id starts from ("<id>-1"), which the URL's hash names */
  id: string
  /** Names the stepper above the steps */
  label: Child
  /** The index of the step the form opens on, from 0, such as the step a failed submit's errors are in; without one it opens on the step the URL's hash names, or on the first step with an invalid field, or the first */
  step?: number | null
  /** The text of a submit button at the end of the last step; leave it out to put your own in the last step */
  submit?: unknown
  /** The Back button's text */
  back_label?: Child
  /** The Next button's text */
  next_label?: Child
}

/** The options and attributes of step. */
export type FormStepsStepPartProps = ElementAttributes<"fieldset"> & {
  /** The step's name: its fieldset's legend and its entry in the stepper */
  title: Child
  /** The step's name in the stepper, when the title is too long for it; the title stays the legend */
  label?: Child
  /** As on lc_fieldset, but before the fields */
  hint?: Child
  /** A CSS selector: while it matches inside the form, the step is disabled, so its fields neither stop Next nor submit, and Next, Back and the stepper pass over it. Not on the last step. To pass over one part of a step, put data-lc-skip-if on any element in it, or skip_if: on an lc_fieldset */
  skip_if?: unknown
  /** A CSS selector: Next is disabled, and the stepper's links don't go past the step, until it matches inside the form. Whatever the page does to make it match (an element a search renders, an attribute a script sets) is the step becoming ready */
  ready_if?: unknown
}

/** The options and attributes of echo. */
export type FormStepsEchoPartProps = ElementAttributes<"span"> & {
  /** The name of the field whose answer it shows, such as "signup[email]" */
  name: string
  /** What it shows while the field has no answer */
  blank?: unknown
  /** What it shows in place of the answer once there is one, such as "Yes" */
  filled?: unknown
}

/** The options and attributes of lc_tw. */
export type TwProps = Attributes & {
}

/** The options and attributes of lc_glass. */
export type GlassProps = ElementAttributes<string> & {
  /** Its look: bar a pill with a hairline, panel and menu rounded, disc a round button; menu and picker lift further and go solid on phones */
  variant?: "bar" | "panel" | "disc" | "menu" | "picker"
  /** The element */
  as?: string
}

/** The options and attributes of lc_heading. */
export type HeadingProps = ElementAttributes<string> & {
  /** Its place in the outline, 1 to 6 */
  level?: 2 | 1 | 3 | 4 | 5 | 6
  /** Its look, apart from its level */
  size?: "heading" | "display" | "title" | "subheading"
  /** A look from a breakpoint up, such as { sm: :title } for a heading that grows from sm; the keys are sm, md and lg */
  size_from?: Attributes | null
  /** Its colour role, as lc_text's tone:; default is the foreground */
  tone?: "default" | "muted" | "primary" | "success" | "warning" | "destructive" | "on_primary"
  /** true links it to itself (it needs id:); an id links it to an element around it, such as its <section>, which a plain element takes as data-lc-anchor-target to keep sticky chrome off its top edge when the link scrolls to it */
  anchor?: unknown
  /** Sets text in a heading role without making it a heading, such as an amount in a row (:span) */
  as?: string
}

/** The options and attributes of lc_hotkeys_dialog. */
export type HotkeysDialogProps = ElementAttributes<"dialog"> & {
  /** Its heading */
  title?: Child
}

/** The options and attributes of lc_icon. */
export type IconProps = ElementAttributes<"svg"> & {
  /** The Heroicon's name, such as "check" */
  name: string
  /** The Heroicons set: outline 24px, solid 24px, mini 20px, micro 16px */
  variant?: "outline" | "solid" | "mini" | "micro"
  /** Names it, so it is an image a screen reader announces; without one it is decoration */
  label?: Child
}

/** The options and attributes of lc_icon_badge. */
export type IconBadgeProps = ElementAttributes<"span"> & {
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

/** The options and attributes of lc_icon_button. */
export type IconButtonProps = ElementAttributes<"button"> & {
  /** Its accessible name */
  label: Child
  /** A Heroicon name; a block renders other content instead, such as an avatar */
  icon?: IconName
  /** The button's size */
  size?: "sm" | "md" | "lg"
  /** The icon's size; size: by default */
  icon_size?: "sm" | "md" | "lg" | null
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
  button_attributes?: Attributes
  /** A number in a badge on its corner, such as the filters that are on or the requests waiting; 0 shows none, and past 99 it reads 99+ */
  count?: number | null
  /** What a screen reader hears for the count, which describes the button, %{count} standing for it; the number by default */
  count_label?: Child
}

/** The options and attributes of lc_icon_button_link_to. */
export type IconButtonLinkToProps = ElementAttributes<"a"> & {
  /** Its accessible name */
  label: Child
  /** Where it goes, as for link_to and button_to */
  url: string
  /** A Heroicon name; a block renders other content instead, such as an avatar */
  icon?: IconName
  /** The button's size */
  size?: "sm" | "md" | "lg"
  /** The icon's size; size: by default */
  icon_size?: "sm" | "md" | "lg" | null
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
  button_attributes?: Attributes
  /** A number in a badge on its corner, such as the filters that are on or the requests waiting; 0 shows none, and past 99 it reads 99+ */
  count?: number | null
  /** What a screen reader hears for the count, which describes the button, %{count} standing for it; the number by default */
  count_label?: Child
}

/** The options and attributes of lc_icon_button_to. */
export type IconButtonToProps = ElementAttributes<"button", "button_to"> & {
  /** Its accessible name */
  label: Child
  /** Where it goes, as for link_to and button_to */
  url: string
  /** A Heroicon name; a block renders other content instead, such as an avatar */
  icon?: IconName
  /** The button's size */
  size?: "sm" | "md" | "lg"
  /** The icon's size; size: by default */
  icon_size?: "sm" | "md" | "lg" | null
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
  button_attributes?: Attributes
  /** Attributes for button_to's form */
  form_attributes?: Attributes
  /** A number in a badge on its corner, such as the filters that are on or the requests waiting; 0 shows none, and past 99 it reads 99+ */
  count?: number | null
  /** What a screen reader hears for the count, which describes the button, %{count} standing for it; the number by default */
  count_label?: Child
}

/** The options and attributes of lc_reveal. */
export type RevealProps = ElementAttributes<string> & {
  /** The element */
  as?: string
  /** Stays shown once it has been seen; false hides it again as it leaves */
  once?: true | false
  /** How much of it must be on screen, from 0 to 1 */
  threshold?: number
  /** Grows or shrinks the screen it enters, as a CSS margin such as "0px 0px -10% 0px" */
  margin?: unknown
}

/** The options and attributes of lc_infinite_scroll. */
export type InfiniteScrollProps = ElementAttributes<"div"> & {
  /** The list's id, the same on every page: the next page is read from the element with it */
  id: string
  /** The next page: its URL, nil on the last page, or a Pagy object (anything with page and next, and page_url if it has one) */
  next: unknown
  /** The list element */
  as?: "ul" | "ol" | "div"
  /** The link to the next page, shown while it loads and without JavaScript */
  more_label?: Child
  /** HTML attributes for the list element */
  items_attributes?: Attributes
  /** When the first page after this one loads: :auto as the link comes into view, :manual when the link is pressed (every page after it then loads by itself) */
  start?: "auto" | "manual"
  /** The query parameter next: sets to the page number when it builds the URL from a Pagy object without page_url */
  page_param?: string
}

/** The options and attributes of lc_inline. */
export type InlineProps = ElementAttributes<string> & {
  /** The space between its children */
  gap?: "tight" | "related" | "heading" | "content" | "group" | "inset" | "section" | "region"
  /** The element */
  as?: string
}

/** The options and attributes of lc_input. */
export type InputProps = ElementAttributes<"input"> & {
  /** The form field's name */
  name?: string
  /** Its value; a Date or Time is written the way type: :date, :time, :datetime-local, :month or :week reads it, and so are min: and max: */
  value?: unknown
  /** The input type, with its keyboard and autofill defaults; otp is a one-time code in even, spaced digits */
  type?: "text" | "search" | "email" | "password" | "tel" | "url" | "number" | "date" | "time" | "datetime-local" | "month" | "week" | "otp"
  /** Height and padding */
  size?: "sm" | "md" | "lg"
  /** outline; filled is a pill with no edge, for search in a picker or sheet; plain is text alone, for a row that draws the focus ring */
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
  char_count?: boolean
  /** Focuses it as the page arrives, but not on a phone or tablet, where the keyboard would open on every page, which the autofocus attribute does; :initial only when the browser loaded the page, not for a Turbo visit */
  focus_on_load?: true | "initial" | null
  /** Attributes for the <input> beyond its id, aria: and its own (placeholder:, autocomplete:, required:), which reach it as keywords, such as its data:. class: and the rest land on the outer element: the input, or the span around it with icon:, leading:, trailing: or format: */
  input_attributes?: Attributes
}

/** The options and attributes of lc_kbd. */
export type KbdProps = ElementAttributes<"kbd"> & {
  /** A key or a combination joined by +, such as "mod+k", "shift+enter" or "esc"; mod is ⌘ on Apple platforms and Ctrl elsewhere */
  keys: Child
}

/** The options and attributes of lc_lazy_frame. */
export type LazyFrameProps = ElementAttributes<"turbo-frame"> & {
  /** The frame's id; the page at src: answers with a turbo-frame of the same id */
  id: string
  /** The URL it loads once it reaches the screen */
  src: string
  /** How many skeleton lines stand in for the content */
  skeleton?: number
  /** Reloads it this often, such as "15s" or 15.seconds; nil never does */
  poll?: unknown
  /** The link to src: that stands in for the frame without JavaScript */
  link_label?: Child
  /** Pads what the frame shows of its own until its content arrives (the placeholder, the message and retry a failed load shows, the link without JavaScript), not the content: sm or md, as a card pads, where the frame sits flush in a tile */
  padding?: "none" | "sm" | "md"
  /** HTML attributes for the row a failed load shows, its message and retry, such as data: */
  error_attributes?: Attributes
}

/** The options and attributes of lc_link. */
export type LinkProps = ElementAttributes<"a"> & {
  /** Where it goes; with a block it is the first argument */
  url: string
  /** Its colour: default is the text's own, or muted or primary */
  tone?: "default" | "muted" | "primary"
  /** Its type size: the text's own by default, or small for a citation or a secondary link under body text */
  size?: "default" | "small"
  /** Covers the card or list row it sits in, which shows its focus ring; its text stays the name, and other controls stay above it */
  stretch?: boolean
}

/** The options and attributes of lc_list_choice. */
export type ListChoiceProps = ElementAttributes<"label"> & {
  /** The row's main line; or pass a block */
  title?: Child
  /** The input's name */
  name: string
  /** The input's value */
  value: unknown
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
  input_attributes?: Attributes
}

/** The options and attributes of lc_list_field. */
export type ListFieldProps = ElementAttributes<"div" | "fieldset" | "span"> & {
  /** The label column's text, which names the control */
  label: Child
  /** Stands for the label in a narrow row; the label stays the accessible name */
  icon?: IconName
  /** Makes the label a <label> for the control with this id */
  id?: string
  /** plain drops the row's panel, for a field drawn inside another element, such as a collapsible's summary */
  variant?: "surface" | "plain"
  /** fieldset names a group of controls with a legend; span sits inside phrasing content */
  as?: "div" | "fieldset" | "span"
}

/** The options and attributes of lc_list_group. */
export type ListGroupProps = ElementAttributes<"ul"> & {
  /** plain drops the rows' panels: rows on the surface around them, a hairline apart, for a list inside a popover, a dialog or a card */
  variant?: "grouped" | "plain"
}

/** The options and attributes of lc_list_item. */
export type ListItemProps = ElementAttributes<string> & {
  /** Its main line */
  title: Child
  /** As on lc_list_row */
  subtitle?: Child
  /** As on lc_list_row */
  icon?: IconName
  /** Links the title to this URL and stretches the link over the row it sits in */
  link?: unknown
  /** Attributes for the title's link */
  link_attributes?: Attributes
  /** As on lc_list_row */
  tone?: "default" | "destructive"
  /** The element; :button makes it one action filling its row */
  as?: string
}

/** The options and attributes of lc_list_motion. */
export type ListMotionProps = ElementAttributes<string> & {
  /** The element */
  as?: string
  /** A CSS selector for the rows that close when a refresh drops them, where they are not the list's own children ("li:has(> h3), h3 + ul > li") */
  item?: unknown
}

/** The options and attributes of lc_list_row. */
export type ListRowProps = ElementAttributes<string> & {
  /** The row's main line; without one the block is the whole row */
  title?: Child
  /** A second line under the title */
  subtitle?: Child
  /** A Heroicon name, or your own markup such as a logo */
  icon?: IconName
  /** Makes it a link: with a title the title is the link and covers the row, so the block can hold controls of its own; without one the row is the <a> */
  href?: string
  /** With a title and href:, attributes for the title's link, such as data: { turbo_frame: "_top" } */
  link_attributes?: Attributes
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

/** The options and attributes of lc_list_section. */
export type ListSectionProps = ElementAttributes<"section"> & {
  /** The heading over the group */
  heading: Child
  /** A note under the group */
  footnote?: unknown
  /** The heading's level */
  level?: 2 | 1 | 3 | 4 | 5 | 6
}

/** The options and attributes of lc_menu. */
export type MenuProps = ElementAttributes<"div"> & {
  /** Names the menu, and is the button trigger's text */
  label?: Child
  /** The panel's id */
  id: string
  /** How the panel lines up along its trigger's edge; start and end follow the writing direction */
  align?: "end" | "start" | "center"
  /** Attributes for the panel, such as its width. class: and the rest land on the outer element: the host around the trigger and the panel, or the panel itself with trigger: false */
  panel_attributes?: Attributes
  /** The edge of its trigger it opens from; a panel that doesn't fit flips */
  side?: "bottom" | "top"
  /** button (the label), icon (an icon button named by the label), rendered HTML for the icon button's content, or false for the panel alone, inside an element of yours marked data-lc-menu that also holds its triggers (lc_menu_trigger_attributes); the kit runs the panel from that mark */
  trigger?: "button" | "icon" | false | Child
  /** The trigger's lc_button variant. Without one the button trigger is secondary and the icon trigger is quiet, a ghost whose icon grows when it is hovered, focused or open; with one the icon trigger takes that variant's fill */
  trigger_variant?: "primary" | "secondary" | "outline" | "ghost" | "glass" | "inset" | null
  /** The trigger's size */
  trigger_size?: "sm" | "md" | "lg"
  /** The icon trigger's Heroicon */
  icon?: IconName
  /** Attributes for the default trigger */
  trigger_attributes?: Attributes
}

/** The options and attributes of lc_menu_group. */
export type MenuGroupProps = ElementAttributes<"div"> & {
  /** The heading over its options */
  label: Child
  /** The group's id, which its label's id starts from */
  id: string
}

/** The options and attributes of lc_menu_option. */
export type MenuOptionProps = ElementAttributes<"button" | "a", "button_to"> & {
  /** Its text; or pass a block */
  label?: Child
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
  shortcut?: unknown
  /** Submits with this HTTP method, as button_to does */
  method?: unknown
  /** button_to's params */
  params?: Attributes
  /** Attributes for button_to's form */
  form_attributes?: Attributes
}

/** The options and attributes of lc_menu_radio. */
export type MenuRadioProps = ElementAttributes<"button" | "a", "button_to"> & {
  /** Its text; or pass a block */
  label?: Child
  /** Whether it is chosen */
  checked: true | false
  /** Sent with lc-menu:choose */
  value?: unknown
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
  method?: unknown
  /** button_to's params */
  params?: Attributes
  /** Attributes for button_to's form */
  form_attributes?: Attributes
}

/** The options and attributes of lc_menu_checkbox. */
export type MenuCheckboxProps = ElementAttributes<"button"> & {
  /** Its text; or pass a block */
  label?: Child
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

/** The options and attributes of lc_meter. */
export type MeterProps = ElementAttributes<"div"> & {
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
  value_text?: unknown
  /** The bar's thickness */
  size?: "md" | "sm" | "lg"
  /** Shows no label above the gauge, which a screen reader still names by it, for a gauge whose name its surroundings show */
  hide_label?: boolean
  /** Attributes of the label */
  label_attributes?: Attributes
  /** Attributes of the <meter> */
  bar_attributes?: Attributes
}

/** The options and attributes of lc_modal_frame. */
export type ModalFrameProps = ElementAttributes<"turbo-frame"> & {
  /** The frame's id, which links name in data-turbo-frame */
  id?: string
}

/** The options and attributes of lc_module_preload_tags. */
export type ModulePreloadTagsProps = Attributes & {
}

/** The options and attributes of lc_controller_preload_tags. */
export type ControllerPreloadTagsProps = Attributes & {
}

/** The options and attributes of lc_nav_list. */
export type NavListProps = ElementAttributes<"nav"> & {
  /** Names the navigation */
  label: Child
  /** vertical is a column of links; horizontal lays them in one row that scrolls sideways and keeps the current link in view */
  orientation?: "vertical" | "horizontal"
  /** How the current link is marked: a fill behind it, or a bar under it over a rule, as tabs */
  indicator?: "fill" | "underline"
  /** sm is the compact row, for links that must fit a phone: less space either side of each link's text */
  size?: "md" | "sm"
  /** Makes the row compact (size: :sm) below this breakpoint and ordinary from it up, where size: :sm is compact at every width */
  size_until?: "sm" | "md" | "lg" | null
  /** Slides the mark to the link pressed, over a transform, for a list that its links do not replace (tabs that show or hide panels, anchors); a list a frame or a visit replaces has no mark to slide, so its mark is simply at the new link, as it is by default */
  slide?: boolean
  /** Where the page is after a link swaps a frame, set before the new content paints: keep leaves it unless the frame's top (the row, when it is inside the frame) has gone above the sticky offset, and then brings it to that line; top always puts the frame's top at that line; false leaves the scroll to the app */
  scroll?: "keep" | "top" | false
  /** Gives each link an equal share of the row's width, as tabs, instead of the width of its text; a row too narrow for them still scrolls. Needs orientation: :horizontal */
  equal?: boolean
  /** Makes the row the phone's dock, wherever it is rendered, until this breakpoint, from which it is an ordinary row; false docks it at every width, as lc_dock's until: false */
  dock_until?: "sm" | "md" | "lg" | false | null
  /** Names it for a view transition while one runs (see lc_app_header) */
  transition_name?: string
  /** The path of the page the reader is on, which a link with current: auto compares its URL with; the request's path by default */
  current_path?: unknown
}

/** The options and attributes of link. */
export type NavListLinkPartProps = ElementAttributes<"a"> & {
  /** The link's text; or pass the URL alone and a block */
  label?: Child
  /** Where it goes */
  url?: string
  /** A Heroicon before the label */
  icon?: IconName
  /** aria-current: page marks the page the reader is on; auto does when the link's URL is the page's, false never */
  current?: "auto" | "page" | false
  /** A muted number after the label */
  count?: unknown
}

/** The options and attributes of group. */
export type NavListGroupPartProps = ElementAttributes<"li"> & {
  /** Names the group, above its links */
  title: Child
}

/** The options and attributes of lc_pager. */
export type PagerProps = ElementAttributes<"nav"> & {
  /** The page before, as [title, url]; nil for none */
  previous?: unknown
  /** The page after, as [title, url]; nil for none */
  next?: unknown
  /** Names the navigation */
  label?: Child
  /** cards shows each page's title; icons is a pair of arrow buttons named by the pages, for a page's header */
  variant?: "cards" | "icons"
}

/** The options and attributes of lc_pagination. */
export type PaginationProps = ElementAttributes<"nav"> & {
  /** A Pagy object, or anything with page and last (or pages); without a block or url:, its page_url(n) builds the links */
  pagy?: Child
  /** The current page, without a Pagy object */
  page?: unknown
  /** How many pages there are, without a Pagy object */
  pages?: unknown
  /** A URL with {page} where the number goes, such as projects_path(page: "{page}") */
  url?: string
  /** How many places the numbers and gaps take, as Pagy's slots: (its own, else 7); under 7 there is no first and last page and no gap */
  slots?: number | null
  /** Names the navigation */
  label?: Child
}

/** The options and attributes of lc_menu_trigger_attributes. */
export type MenuTriggerAttributesProps = ElementAttributes<"button"> & {
  /** The id of the panel it opens, an lc_menu or lc_popover rendered with trigger: false */
  id: string
}

/** The options and attributes of lc_popover_trigger_attributes. */
export type PopoverTriggerAttributesProps = ElementAttributes<"button"> & {
  /** The id of the panel it opens, an lc_menu or lc_popover rendered with trigger: false */
  id: string
}

/** The options and attributes of lc_picker_panel. */
export type PickerPanelProps = ElementAttributes<"dialog"> & {
  /** The dialog's id, which data-lc-dialog-open="<id>" on an element opens it by */
  id: string
  /** Names the dialog */
  label: Child
  /** Its width from sm up */
  size?: "md" | "lg"
}

/** The options and attributes of search. */
export type PickerPanelSearchPartProps = ElementAttributes<"div"> & {
}

/** The options and attributes of tabs. */
export type PickerPanelTabsPartProps = ElementAttributes<"div"> & {
}

/** The options and attributes of body. */
export type PickerPanelBodyPartProps = ElementAttributes<"div"> & {
}

/** The options and attributes of footer. */
export type PickerPanelFooterPartProps = ElementAttributes<"footer"> & {
}

/** The options and attributes of lc_popover. */
export type PopoverProps = ElementAttributes<"div"> & {
  /** Names the trigger, and the panel unless title: does */
  label: Child
  /** A heading that names the panel */
  title?: Child
  /** The panel's id */
  id: string
  /** How the panel lines up along its trigger's edge; start and end follow the writing direction */
  align?: "end" | "start" | "center"
  /** Attributes for the panel, such as its width. class: and the rest land on the outer element: the host around the trigger and the panel, or the panel itself with trigger: false */
  panel_attributes?: Attributes
  /** The edge of its trigger it opens from; a panel that doesn't fit flips */
  side?: "bottom" | "top"
  /** button (the label), icon (an icon button named by the label), rendered HTML for the icon button's content, or false for the panel alone, inside an element of yours marked data-lc-popover that also holds its triggers (lc_popover_trigger_attributes); the kit runs the panel from that mark */
  trigger?: "button" | "icon" | false | Child
  /** The trigger's lc_button variant. Without one the button trigger is secondary and the icon trigger is quiet, a ghost whose icon grows when it is hovered, focused or open; with one the icon trigger takes that variant's fill */
  trigger_variant?: "primary" | "secondary" | "outline" | "ghost" | "glass" | "inset" | null
  /** The trigger's size */
  trigger_size?: "sm" | "md" | "lg"
  /** The icon trigger's Heroicon */
  icon?: IconName
  /** Attributes for the default trigger */
  trigger_attributes?: Attributes
  /** A hint: it also opens while a mouse rests on the trigger and closes when the pointer leaves the trigger and the panel. A tap, a click or a key toggles it as for any popover, and a click while it is open from a hover keeps it open */
  hover?: boolean
}

/** The options and attributes of trigger. */
export type PopoverTriggerPartProps = Attributes & {
}

/** The options and attributes of lc_progress. */
export type ProgressProps = ElementAttributes<"div"> & {
  /** Names the bar, above it, and to a screen reader */
  label: Child
  /** How far it has got; nil is indeterminate, for work whose length is unknown */
  value?: number | null
  /** The value when it is done */
  max?: number
  /** What the value reads, beside the label and to a screen reader, such as "3 of 10 lessons"; the percentage by default, false for none */
  value_text?: unknown
  /** The fill's colour role */
  tone?: "default" | "success" | "warning" | "destructive"
  /** The bar's thickness */
  size?: "md" | "sm" | "lg"
  /** Shows no label above the bar, which a screen reader still names by it, for a bar whose name its surroundings show */
  hide_label?: boolean
  /** Attributes of the label */
  label_attributes?: Attributes
  /** Attributes of the <progress> */
  bar_attributes?: Attributes
}

/** The options and attributes of lc_prose. */
export type ProseProps = ElementAttributes<"div"> & {
  /** Its text size: large for an answer or an introduction that reads bigger than a page's body; --lc-reading-size sets any other */
  size?: "body" | "large"
  /** Its ink: muted, or default for the foreground, with the list markers following --lc-reading-marker */
  tone?: "muted" | "default"
  /** Links every h2, h3 and h4 with an id to itself, as rendered Markdown's headings do */
  anchors?: boolean
}

/** The options and attributes of lc_radio. */
export type RadioProps = ElementAttributes<"label" | "input"> & {
  /** As on lc_checkbox */
  label: Child
  /** The input's name */
  name: string
  /** The input's value */
  value: unknown
  /** Starts checked */
  checked?: boolean
  /** A line under the label that describes the control */
  hint?: Child
  /** As hint:, and marks the control invalid */
  error?: Child
  /** Attributes for the <input> beyond its id, aria: and its own (disabled:, required:, form:), which reach it as keywords, such as its data:; class: and the rest place the label */
  input_attributes?: Attributes
  /** As on lc_checkbox */
  variant?: "default" | "card"
}

/** The options and attributes of lc_rating. */
export type RatingProps = ElementAttributes<"span" | "fieldset", never, "error" | "hint" | "id" | "legend" | "size" | "skip_if"> & Partial<FieldsetProps> & {
  /** With name:, the whole number of stars checked to start with; without it, the rating shown, such as 4.5 */
  value?: unknown
  /** The radios' name, which makes it an input; without one it only shows value: */
  name?: string
  /** Names the stars: the legend of an input, which needs one; a shown rating reads "4.5 out of 5" unless it is given */
  label?: Child
  /** How many stars */
  max?: number
  /** An input starts with a choice of no stars, which submits "", so a rating can be taken back */
  clearable?: boolean
}

/** The options and attributes of lc_reorder. */
export type ReorderProps = ElementAttributes<"div"> & {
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
  form_attributes?: Attributes
  /** plain draws no list group and wraps no row in a padded list row: the list is the items you give it, and class: on an item styles its row */
  variant?: "grouped" | "plain"
  /** handle: only a row's handle drags it. row: the whole row drags, the handle staying for the keyboard and screen readers: a mouse or pen drags after moving a few pixels, a finger after a long press (the page still scrolls under it), and a link, button or field in the row works as itself */
  drag?: "handle" | "row"
  /** Rows down the page, or items along a line that wraps, such as chips (the left and right arrows move them) */
  orientation?: "vertical" | "horizontal"
}

/** The options and attributes of item. */
export type ReorderItemPartProps = ElementAttributes<"li"> & {
  /** The item's main line, which names its handle and the announcements */
  title: Child
  /** The item's hidden field's value, such as its record's id */
  value: unknown
  /** false makes an item that can't be dragged or picked up for now: it stays in the list and its field is sent, and the others can move past it. It renders data-fixed and its handle hidden; your script removes data-fixed to let it move (a language switched on) and sets it to stop it again */
  draggable?: true | false
  /** As on lc_list_row */
  subtitle?: Child
  /** As on lc_list_row */
  icon?: IconName
}

/** The options and attributes of handle. */
export type ReorderHandlePartProps = ElementAttributes<"button", never, "button_attributes" | "count" | "count_label" | "elevated" | "icon" | "icon_size" | "shape" | "size" | "tone" | "tooltip" | "variant"> & Partial<IconButtonProps> & {
}

/** The options and attributes of lc_row_link. */
export type RowLinkProps = ElementAttributes<"a" | "button" | "label"> & {
  /** Where it goes; without one it is a button */
  href?: string
  /** On a link, its aria-current: true marks the chosen one of its set, page the page the reader is on, and auto marks page when the link's URL is the page's */
  current?: false | true | "page" | "auto"
  /** On a button: true or false makes it a toggle; pass false to the other rows of the set, and leave it out on a row that only opens something */
  pressed?: true | false | null
  /** Pulls the row out by its own padding, so its text lines up with a padded card's and its hover has room */
  bleed?: boolean
  /** label wraps a control, such as a radio, that the row picks; a link with href, a button without by default */
  as?: "a" | "button" | "label" | null
}

/** The options and attributes of lc_search. */
export type SearchProps = ElementAttributes<"div"> & {
  /** Names the dialog and the field */
  label: Child
  /** The URL the field requests as the user types, with the query in param:, answered with lc_search_group and lc_search_result */
  src?: string
  /** The query's parameter */
  param?: unknown
  /** The field's placeholder; label: by default */
  placeholder?: string
  /** The trigger's text, which names it */
  trigger_label?: Child
  /** The trigger's look: default is an icon button on phones and a filled pill with its text from sm up; plain is its icon-less text at every width, with no fill, filling the box it is placed in, for a trigger inside a bar of your own */
  variant?: "default" | "plain"
  /** The note for a query with no results; %{query} stands for the query */
  empty?: Child
  /** The page-wide key that opens it: a letter or digit with a modifier, mod being ⌘ on Apple platforms and Ctrl elsewhere; nil drops it */
  shortcut?: unknown
  /** The dialog's id, for a page with two searches */
  id?: string
  /** Keeps the queries a person searched with on this device and offers them while the field is empty: true, or the localStorage key to keep them under ("lc-search:<id>" for true) */
  history?: false | true | string
  /** How many recent queries history: keeps */
  history_limit?: number
  /** What history: keeps: the queries searched with, which a press searches again, or the results opened (each one's link, title and detail), which a press opens again */
  history_items?: "queries" | "results"
  /** Opens as a dropdown from the trigger, or from the nearest element around it marked data-lc-search-anchor, instead of over the whole page: the field lands on that box, the results hang under it, and the page stays clear. Below sm it spans the screen at the box's top */
  anchored?: boolean
}

/** The options and attributes of lc_search_group. */
export type SearchGroupProps = ElementAttributes<"div"> & {
  /** The heading over its results */
  title: Child
}

/** The options and attributes of lc_search_result. */
export type SearchResultProps = ElementAttributes<"a"> & {
  /** The result's main line */
  title: Child
  /** Where it goes */
  url: string
  /** A line of detail under the title */
  detail?: Child
  /** A Heroicon in a badge before it */
  icon?: IconName
  /** Words the browser filter matches without showing them */
  keywords?: unknown
}

/** The options and attributes of lc_section. */
export type SectionProps = ElementAttributes<"section"> & {
  /** The heading */
  title: Child
  /** The heading's level */
  level?: 2 | 1 | 3 | 4 | 5 | 6
  /** Content, or a callable, for the end of the heading row */
  actions?: unknown
  /** Links the heading to the section's id:, for pages readers link into */
  anchor?: boolean
  /** The breakpoint from which the heading row shows, for content that explains itself on a phone; below it the heading stays for screen readers. nil shows it at every width */
  header_from?: "sm" | null
}

/** The options and attributes of lc_section_header. */
export type SectionHeaderProps = ElementAttributes<string> & {
  /** The element */
  as?: string
}

/** The options and attributes of lc_select. */
export type SelectProps = ElementAttributes<"span" | "select"> & {
  /** The options, as for options_for_select; or a block renders the <option>s */
  choices?: Child
  /** The form field's name */
  name?: string
  /** The chosen value, among choices */
  value?: unknown
  /** A first option with no value, such as "Choose a plan" */
  prompt?: unknown
  /** true adds an empty first option; a string names it */
  include_blank?: unknown
  /** The control's height */
  size?: "sm" | "md" | "lg"
  /** Attributes for the <select> beyond its id, aria: and its own (multiple:, disabled:, required:), which reach it as keywords, such as its data: or the rows of a list (size:); class: and the rest place the span */
  input_attributes?: Attributes
}

/** The options and attributes of lc_select_trigger. */
export type SelectTriggerProps = ElementAttributes<"button"> & {
  /** The value it shows, which truncates */
  value?: unknown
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

/** The options and attributes of lc_separator. */
export type SeparatorProps = ElementAttributes<"div" | "hr"> & {
  /** Text centred on the line, such as "or"; nil draws only the line */
  label?: Child
  /** A line across the row, or a line between items in a row */
  orientation?: "horizontal" | "vertical"
  /** Its colour role: the line and its label in the tone's ink, such as primary above what's new */
  tone?: "default" | "primary" | "success" | "warning" | "destructive"
  /** Only draws the line, which assistive technology skips; by default it is a separator a screen reader announces */
  decorative?: boolean
}

/** The options and attributes of lc_sheet. */
export type SheetProps = ElementAttributes<"dialog"> & {
  /** Where a phone sheet rests: fit is its content's height, large fills the screen, %i[medium large] rests at half and drags, or steps with its grabber, to all of it */
  detents?: "fit" | "large" | readonly ["medium", "large"]
  /** Draws the dialog's frame at lc_dialog's width from sm up; without it the frame is yours */
  size?: "sm" | "md" | "lg" | "xl" | null
  /** Opens it as it arrives: a sheet in a Turbo frame's response or a stream opens by itself, and once closed leaves a frame it is all the contents of */
  open?: boolean
  /** A drawer at every width: full height against the screen's start or end edge, sliding in from it, at lc_dialog's width (sm by default). It has no detents */
  edge?: "start" | "end" | null
  /** With open:, the address the page takes as the sheet arrives on a visit of its own: the page behind it, so a reload or a save's refresh shows that page. Loaded into a frame by a link, it leaves the address alone */
  page_url?: unknown
  /** With open:, closing leaves it where it arrived, frame and all, for its trigger to open again */
  keep_in_frame?: boolean
}

/** The options and attributes of close. */
export type SheetClosePartProps = ElementAttributes<"button", never, "button_attributes" | "count" | "count_label" | "elevated" | "icon" | "icon_size" | "shape" | "size" | "tone" | "tooltip" | "variant"> & Partial<IconButtonProps> & {
  /** Names the button, which closes the sheet */
  label: Child
}

/** The options and attributes of header. */
export type SheetHeaderPartProps = ElementAttributes<"header"> & {
}

/** The options and attributes of footer. */
export type SheetFooterPartProps = ElementAttributes<"footer"> & {
}

/** The options and attributes of lc_skeleton. */
export type SkeletonProps = ElementAttributes<"span"> & {
  /** line is a rounded bar, round a pill, circle a pill as wide as it is tall (an avatar); line and round are full width unless class: sizes them */
  shape?: "line" | "round" | "circle"
  /** How tall it is: a line of text by default; a number of --spacing steps (14 is 3.5rem), or sm, md or lg for the height of a control of that size, to stand where one will be */
  height?: number | "sm" | "md" | "lg" | null
}

/** The options and attributes of lc_skip_link. */
export type SkipLinkProps = ElementAttributes<"a"> & {
  /** The id it skips to; "#main" by default */
  target?: Child
  /** Its text */
  label?: Child
}

/** The options and attributes of lc_snap_sheet. */
export type SnapSheetProps = ElementAttributes<"div"> & {
  /** The breakpoint from which it is a plain element in your own frame, or false for a sheet at every width */
  until?: "sm" | "md" | "lg" | false
  /** The heights it rests at, lowest first: the handle steps through them and a drag lands on the nearest */
  rests?: readonly ["peek", "half", "full"] | readonly ["peek", "full"] | readonly ["half", "full"]
  /** The rest it shows as the page loads; the lowest by default */
  snap?: "peek" | "half" | "full" | null
  /** Attributes for the handle; aria: { label: } names it */
  handle_attributes?: Attributes
}

/** The options and attributes of body. */
export type SnapSheetBodyPartProps = Attributes & {
}

/** The options and attributes of lc_spinner. */
export type SpinnerProps = ElementAttributes<"span"> & {
  /** Its size */
  size?: "sm" | "md" | "lg"
  /** Announced with role="status"; nil hides the spinner, for one beside text that says what is loading */
  label?: Child
}

/** The options and attributes of lc_split. */
export type SplitProps = ElementAttributes<string> & {
  /** The aside's width from lg: 16rem, 20rem or 24rem */
  aside?: "sm" | "md" | "lg"
  /** The element */
  as?: string
}

/** The options and attributes of lc_split_button. */
export type SplitButtonProps = ElementAttributes<"div"> & {
  /** The action's text, or rendered HTML */
  label: Child
  /** The panel's id */
  id: string
  /** How the panel lines up along its trigger's edge; start and end follow the writing direction */
  align?: "end" | "start" | "center"
  /** Attributes for the panel, such as its width. class: and the rest land on the outer element: the host around the trigger and the panel, or the panel itself with trigger: false */
  panel_attributes?: Attributes
  /** Makes the action a link */
  href?: string
  /** Names the toggle and its menu */
  menu_label?: Child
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
  icon_position?: "start" | "end"
  /** Attributes for the action */
  action_attributes?: Attributes
  /** Attributes for the toggle */
  toggle_attributes?: Attributes
}

/** The options and attributes of lc_stack. */
export type StackProps = ElementAttributes<string> & {
  /** The space between its children */
  gap?: "tight" | "related" | "heading" | "content" | "group" | "inset" | "section" | "region"
  /** The element, such as :section, :ul or :form, for layout that carries meaning */
  as?: string
}

/** The options and attributes of lc_stepper. */
export type StepperProps = ElementAttributes<"ol"> & {
  /** Names the list, such as "Sign-up progress" */
  label: Child
  /** The step the person is on, by its index from 0; the steps before it are done. Or pass value: */
  step?: number | null
  /** The step the person is on, by its value or title, in place of step: */
  value?: unknown
}

/** The options and attributes of step. */
export type StepperStepPartProps = ElementAttributes<"li"> & {
  /** The step's name */
  title: Child
  /** What lc_stepper's value: calls it; its title by default */
  value?: unknown
  /** Links the step, such as a done step back to its page */
  href?: string
}

/** The options and attributes of lc_switch. */
export type SwitchProps = ElementAttributes<"label" | "input"> & {
  /** The label's text; nil renders the control in a label that is only its hit area, as on lc_checkbox, or with bare: only the input */
  label: Child
  /** The input's name */
  name?: string
  /** The input's value */
  value?: unknown
  /** Starts checked */
  checked?: boolean
  /** Submitted while unchecked, as Rails' check_box does; nil omits it */
  unchecked_value?: unknown
  /** A line under the label that describes the control */
  hint?: Child
  /** As hint:, and marks the control invalid */
  error?: Child
  /** Attributes for the <input> beyond its id, aria: and its own (disabled:, required:, form:), which reach it as keywords, such as its data:; class: and the rest place the label */
  input_attributes?: Attributes
  /** Renders only the <input role="switch">, for a row that is already the label, such as lc_list_row as: :label; label is nil, and class: and the rest land on the input, which the row's text names. No hint: or error: */
  bare?: boolean
}

/** The options and attributes of lc_table. */
export type TableProps = ElementAttributes<"div" | "table"> & {
  /** Names the scrolling region; or pass aria: { labelledby: } for a heading on the page */
  label?: Child
  /** false renders the bare table, for one that always fits */
  scroll?: true | false
  /** framed rounds the region that scrolls and draws a hairline around it, for a table on its own on the page */
  variant?: "default" | "framed"
  /** Its cells' padding: sm a step less, for a dense table, lg a step more; none keeps the cells' and drops the first and last columns' outer padding, so its text lines up with the text around it, as in a padded card */
  padding?: "md" | "sm" | "lg" | "none"
  /** Attributes for the <table>; class: and the rest land on the outer element: the selection's wrapper, else the region that scrolls, else the table */
  table_attributes?: Attributes
  /** The query parameter a sort link sets to its column's key */
  sort_param?: string
  /** The query parameter a sort link sets to asc or desc */
  direction_param?: string
  /** The query parameter a sort link drops, so the new order starts on its first page; nil keeps it */
  page_param?: string
  /** The name each row's checkbox submits its value under */
  select_name?: string
}

/** The options and attributes of sort. */
export type TableSortPartProps = ElementAttributes<"th"> & {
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

/** The options and attributes of select_all. */
export type TableSelectAllPartProps = ElementAttributes<"th"> & {
  /** How many rows match across every page: once every row shown is selected, the bar offers to select them all */
  matching?: number | null
  /** The hidden field the actions form sends, with the value true, while every matching row is selected */
  matching_name?: string
}

/** The options and attributes of select. */
export type TableSelectPartProps = ElementAttributes<"td"> & {
  /** What the row's checkbox submits, such as the record's id */
  value: unknown
  /** Names the row's checkbox: "Select <label>" */
  label: Child
  /** Starts selected */
  checked?: boolean
}

/** The options and attributes of actions. */
export type TableActionsPartProps = ElementAttributes<"form", "form_with"> & {
  /** Where the actions bar's form submits; a button's formaction: sends one elsewhere */
  url: string
}

/** The options and attributes of lc_tabs. */
export type TabsProps = ElementAttributes<"div"> & {
  /** The id each tab's and panel's id starts from */
  id: string
  /** Names the tab list */
  label: Child
  /** The value (or label) of the tab shown first; the first by default */
  value?: unknown
  /** A query parameter that keeps the open tab in the page's address, rewritten as a tab is chosen (Back doesn't walk through tabs), so a form in a panel that redirects back, or a reload, lands on the same tab; the tab shown first is the one the address names, unless value: says otherwise */
  tab_param?: string
  /** Attributes for the tab list */
  list_attributes?: Attributes
}

/** The options and attributes of panel. */
export type TabsPanelPartProps = ElementAttributes<"div"> & {
  /** The tab's text */
  label: Child
  /** What lc_tabs' value: and lc-tabs:change call it; its label by default */
  value?: unknown
}

/** The options and attributes of lc_tag_input. */
export type TagInputProps = ElementAttributes<"div" | "input"> & {
  /** The name every tag submits under, with [] added: "place[tags]" submits place[tags][] once per tag */
  name: string
  /** The tags it starts with */
  value?: unknown
  /** Tags offered as the person types, from a native <datalist> */
  suggestions?: unknown
  /** The most tags it takes; nil for no limit */
  max?: number | null
  /** Attributes for the text field beyond its id, aria: and its own (placeholder:, disabled:), which reach it as keywords, such as its data:; class: and the rest place the box that holds the tags and the field */
  input_attributes?: Attributes
}

/** The options and attributes of lc_text. */
export type TextProps = ElementAttributes<string> & {
  /** Its type role */
  size?: "body" | "small" | "label" | "caption" | "eyebrow"
  /** Its colour role. default is --lc-text-ink, which an app sets on the text or around it for an ink of its own, such as an unknown value's. on_primary is for text on the primary fill, a little softer than a heading. A <strong> in muted text keeps the full ink */
  tone?: "default" | "muted" | "primary" | "success" | "warning" | "destructive" | "on_primary"
  /** The element, such as :span inside a row */
  as?: string
}

/** The options and attributes of lc_textarea. */
export type TextareaProps = ElementAttributes<"textarea"> & {
  /** The form field's name */
  name?: string
  /** The text, instead of content or a block */
  value?: unknown
  /** Grows with its text */
  autogrow?: boolean
  /** As on lc_input */
  focus_on_load?: true | "initial" | null
  /** Shows how many characters it holds under the field, out of its maxlength: when it has one, and describes the field to a screen reader as it takes focus. The counter's span takes class: and the rest in place of the textarea */
  char_count?: boolean
}

/** The options and attributes of lc_theme_script. */
export type ThemeScriptProps = ElementAttributes<"script"> & {
  /** The localStorage key that keeps the choice */
  storage_key?: string
  /** The choice your server saved, which wins over the browser's: system, light or dark */
  choice?: "system" | "light" | "dark" | null
  /** The choice of a person who has made none: system follows the device; light or dark never does until they choose system */
  default?: "system" | "light" | "dark"
  /** This page's theme whatever the choice, light or dark, through Turbo visits too (a light-only public page); nil follows the choice */
  force?: "light" | "dark" | null
  /** Dark Reader's dark mode (data-darkreader-scheme="dark" on <html>) turns the kit's dark theme on */
  dark_reader?: boolean
  /** true takes the request's Content Security Policy nonce; a string is the nonce; false renders none */
  nonce?: unknown
}

/** The options and attributes of lc_theme_switcher. */
export type ThemeSwitcherProps = ElementAttributes<"div" | "button" | "nav", never, "align" | "as" | "button_attributes" | "checked" | "columns" | "count" | "count_label" | "elevated" | "hint" | "icon" | "icon_size" | "id" | "label" | "layout" | "leading" | "name" | "panel_attributes" | "scroll" | "selection" | "shape" | "side" | "size" | "tone" | "tooltip" | "trigger" | "trigger_attributes" | "trigger_size" | "trigger_variant" | "value" | "variant"> & Partial<ToggleGroupProps> & Partial<MenuProps> & Partial<MenuCheckboxProps> & Partial<IconButtonProps> & {
  /** Names the group; toggle and switch are named Dark theme by default */
  label?: Child
  /** The choice your server knows; without one the browser checks the stored choice */
  value?: "system" | "light" | "dark" | null
  /** Its radios' name, for a form of yours; numbered by default, so two switchers on a page stay two groups; the menu's id starts with it */
  name?: string
  /** Where a pick is also saved: the choice goes to it as a PATCH of theme=<choice>, with the CSRF token when the page has one, for an app that keeps the theme in a cookie or its server prefs because its anonymous HTML is cached; a failure shows the request toast */
  persist_url?: unknown
  /** segmented shows the three choices; menu is one icon button, the choice's icon, that opens them as a menu; toggle is one icon button, pressed while the page is dark, that flips light and dark; switch is a menu item (in an lc_menu) that does the same */
  variant?: "segmented" | "menu" | "toggle" | "switch"
  /** Shows each choice as its icon, its label kept for assistive technology */
  icon_only?: boolean
}

/** The options and attributes of lc_theme_color_meta_tag. */
export type ThemeColorMetaTagProps = ElementAttributes<"meta"> & {
  /** The colour the browser's bars take before the script reads the page's background */
  content?: unknown
}

/** The options and attributes of lc_toast. */
export type ToastProps = ElementAttributes<"div"> & {
  /** What it says; or pass a block */
  message?: Child
  /** Its colour role and icon, as on lc_alert; success for an action that went through */
  tone?: "default" | "primary" | "success" | "warning" | "destructive"
  /** Milliseconds it stays; by default 5 to 10 seconds by its length, and 0 (until closed) when destructive */
  timeout?: unknown
  /** Adds a close button, which a toast that stays always has */
  dismissible?: unknown
  /** A path that reverses the action: an Undo button after the message submits to it through Turbo. The toast stays 10 seconds and closes only by its buttons */
  undo?: unknown
  /** Holds the toast in a template until the page refresh the same response asks for renders (or 2 seconds, if none comes), so it lands with the change it names; it keeps its place through that refresh's morph. Give it an id: to choose the one it is kept by */
  after_refresh?: boolean
  /** The HTTP method of the undo request */
  undo_method?: "post" | "patch" | "put" | "delete"
  /** Parameters the undo request sends, as button_to's params: (a list becomes name[] fields, such as ids: [3, 4]) */
  undo_params?: unknown
}

/** The options and attributes of action. */
export type ToastActionPartProps = ElementAttributes<"span"> & {
}

/** The options and attributes of lc_toast_region. */
export type ToastRegionProps = ElementAttributes<"div"> & {
  /** The edge toasts stack at */
  placement?: "bottom_end" | "bottom_center" | "top_end" | "top_center"
  /** The edge below the sm breakpoint; placement: by default */
  mobile_placement?: "bottom_end" | "bottom_center" | "top_end" | "top_center" | null
  /** The look of every toast it shows, the kit's request toasts too: glass is the frosted pill; inverted is smoked glass, dark on a light page and a raised light step on a dark one, the polarity of a tooltip */
  variant?: "glass" | "inverted"
  /** With more than one toast, the older ones collapse behind the newest and fan out to the column on hover, on focus within and on a tap, and their clocks wait meanwhile; toasts then no longer replace each other */
  stack?: boolean
  /** Reports a Turbo request that fails (a toast with Retry, the screen kept as it was), one that outlasts its timeout, an expired session, an answer too large to send, a 429 or a 503 with Retry-After (the toast says how long to wait), an error page that isn't the app's own, and the browser going offline; a frame answered without the frame visits the page it got */
  requests?: boolean
}

/** The options and attributes of lc_toc. */
export type TocProps = ElementAttributes<"nav"> & {
  /** Names the navigation */
  label?: Child
  /** vertical is a column of links along a rule, with a bar that slides up and down; horizontal is one row of links, as section tabs, with an underline that slides sideways and a row that scrolls to keep the current link in view */
  orientation?: "vertical" | "horizontal"
  /** Rendered HTML, such as Markdown output, whose headings with an id it lists; or a block */
  headings?: unknown
  /** The heading levels headings: lists, the deeper ones nested */
  levels?: unknown
  /** A CSS selector for the element that scrolls the sections, when the page doesn't: the nearest element around them that matches it and scrolls, so "#sheet-body, #panel" follows whichever scrolls at the reader's width */
  scroller?: unknown
  /** Attributes for the list, such as an id a Turbo stream appends links to */
  list_attributes?: Attributes
}

/** The options and attributes of link. */
export type TocLinkPartProps = ElementAttributes<"a"> & {
  /** The entry's text; or pass the anchor alone and a block, for content of your own */
  label: Child
  /** An in-page anchor, such as "#usage" */
  url?: string
  /** Nests the entry under the one above it */
  indent?: boolean
}

/** The options and attributes of lc_toggle. */
export type ToggleProps = ElementAttributes<"button" | "a"> & {
  /** Its text; or pass a block */
  label?: Child
  /** Starts on; aria: { pressed: } instead means the caller owns the state and the toggle drops its controller. On lc_toggle_to, whether the server's state is on */
  pressed?: boolean
  /** filled, or dashed with no fill, for an optional choice among chips */
  variant?: "filled" | "dashed"
  /** Height and padding */
  size?: "md" | "sm" | "lg"
  /** Makes it a link */
  href?: string
  /** On a link: true for aria-current="true", :page for the page the reader is on */
  current?: true | false | "page" | null
  /** A leading icon: a Heroicon name, or your own markup such as an emoji */
  icon?: IconName
  /** A square of just the icon; the label stays its accessible name */
  icon_only?: boolean
  /** Text that describes it, or true to echo the label, as on lc_icon_button; the lc-tooltip span around it is then its outer element, which class: and the other attributes land on */
  tooltip?: Child
  /** Attributes for the toggle's own button (or link), such as its id:, aria:, data: or disabled:; they join the rest without tooltip: */
  button_attributes?: Attributes
}

/** The options and attributes of lc_toggle_to. */
export type ToggleToProps = ElementAttributes<"button", "button_to"> & {
  /** Its text; or pass a block */
  label?: Child
  /** Where its form submits, as for button_to; with a block it is the first argument */
  url: string
  /** Starts on; aria: { pressed: } instead means the caller owns the state and the toggle drops its controller. On lc_toggle_to, whether the server's state is on */
  pressed?: boolean
  /** filled, or dashed with no fill, for an optional choice among chips */
  variant?: "filled" | "dashed"
  /** Height and padding */
  size?: "md" | "sm" | "lg"
  /** Attributes for button_to's form */
  form_attributes?: Attributes
  /** A leading icon: a Heroicon name, or your own markup such as an emoji */
  icon?: IconName
  /** A square of just the icon; the label stays its accessible name */
  icon_only?: boolean
  /** Text that describes it, or true to echo the label, as on lc_icon_button; the lc-tooltip span around it is then its outer element, which class: and the other attributes land on */
  tooltip?: Child
  /** Attributes for the toggle's own button (or link), such as its id:, aria:, data: or disabled:; they join the rest without tooltip: */
  button_attributes?: Attributes
}

/** The options and attributes of lc_toggle_group. */
export type ToggleGroupProps = ElementAttributes<"div" | "nav"> & {
  /** Names the group */
  label: Child
  /** Makes its items native radios inside labels, which bring their own arrows, form value and reset */
  name?: string
  /** kit has the group keep its own choice (arrows, a click, Space on the checked one); app leaves it to your controller: the items are buttons carrying aria-checked as rendered, which your controller moves, with no lc-selection on the group */
  selection?: "kit" | "app"
  /** The selected item's value; a button group without one starts with nothing selected */
  value?: unknown
  /** :nav makes its items links, the current one marked with aria-current */
  as?: "div" | "nav"
  /** segmented is one track with a sliding selection; pills lays the items out as chips */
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

/** The options and attributes of lc_toggle_group_item. */
export type ToggleGroupItemProps = ElementAttributes<"a" | "label" | "button"> & {
  /** Its text; or pass a block */
  label?: Child
  /** In a named or button group: its value; the label by default */
  value?: unknown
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
  icon_only?: boolean
  /** In a named group: attributes for the radio */
  input_attributes?: Attributes
}

/** The options and attributes of lc_tooltip. */
export type TooltipProps = ElementAttributes<"span"> & {
  /** The hint */
  text: Child
  /** Points the trigger's aria-describedby at the tooltip, for text that adds to the trigger's name; leave it out when it repeats the name */
  describes?: boolean
  /** The tooltip's id; a random one by default, unique across Turbo renders */
  id?: string
  /** Which side of the trigger it shows on */
  side?: "top" | "bottom"
}

/** The options and attributes of lc_view_transition_meta_tag. */
export type ViewTransitionMetaTagProps = ElementAttributes<"meta"> & {
  /** Runs a transition on every visit, a crossfade of the whole page where nothing is named; by default a visit from a page with nothing named on screen swaps it plainly */
  crossfade?: boolean
}
