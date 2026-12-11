# lostcoords-ui

Render complete UI components from Rails views. Helpers write semantic HTML, accessible attributes and
Stimulus wiring; one stylesheet styles them. The Rails engine plugs into Propshaft, importmap and
`tailwindcss-rails`.

```erb
<%= lc_button "Save changes", type: :submit, icon: "check" %>
<%= lc_button_link_to "Projects", projects_path, variant: :secondary %>

<%= lc_card do %>
  <%= lc_field label: "Project name", id: "project-name" do |field| %>
    <%= lc_input name: "project[name]", **field %>
  <% end %>
<% end %>
```

It needs Ruby 4.0, Rails 8.1, Tailwind v4 and Stimulus. Every component, with live examples and
its options, is at [ui.lostcoords.com](https://ui.lostcoords.com). `CHANGELOG.md` lists every
release and how to upgrade.

It is built for Safari 17.5, Chrome 122, Firefox 128 and later, which `Lostcoords::Ui::BROWSERS`
holds. The [Browser support guide](https://ui.lostcoords.com/browser-support) lists each newer
feature the kit uses and what a person sees in a browser without it, and each interactive
component's page has a table of its keys and one of the roles and ARIA attributes it renders (also
in `/api.json`, as `accessibility`).

To turn older browsers away, hand the same list to Rails in `ApplicationController`:

```ruby
allow_browser versions: Lostcoords::Ui::BROWSERS
```

Rails' `versions: :modern` also lets in Safari 17.2 to 17.4, Chrome 120 and 121, Firefox 121 to 127
and Opera 106 and 107, which the kit doesn't support. Chrome on an iPhone reports its own version
rather than the version of iOS it runs on, so neither list turns it away on iOS before 17.5.

## Install

```ruby
# Gemfile
gem "lostcoords-ui", "~> 0.22.0"
```

```css
/* app/assets/tailwind/application.css, after @import "tailwindcss" */
@import "../builds/tailwind/lostcoords_ui.css";
```

```javascript
// app/javascript/application.js
import "lostcoords/ui"
```

```javascript
// app/javascript/controllers/index.js
import { lazyLoadControllersFrom } from "@hotwired/stimulus-loading"
import { application } from "controllers/application"

lazyLoadControllersFrom("controllers", application)
```

That is the whole install. `tailwindcss-rails` writes the stylesheet's path from the installed gem
on every build. `import "lostcoords/ui"` makes `aria-disabled` controls ignore a click, shows every
`lc_tooltip`, animates every `lc_collapsible` and copies from every `lc_copy_button` through
listeners on the document, follows Turbo's requests (see Requests), and routes Turbo's
`data-turbo-confirm` through `lc_confirm_dialog`. It edits every `lc_tag_input` the same way and
marks Apple platforms for `lc_kbd`. It also skips Turbo's writes of `<html lang>` and `dir` that
hold the values they have already (Chrome restyles the whole page for each), through `setAttribute`
on that one element.

It is a small core (about 13 KB gzipped): the guards, the request layer, the platform mark and copy
buttons, whose click has to reach the clipboard while it still counts as the person's. Every other
behaviour (tooltips, collapsibles, menus and popovers with `delegated_panels` on, live validation, unsaved changes, polling, the theme, view
transitions, autosubmit, optimistic forms, tag inputs, resend buttons, the in-view marker, hotkeys,
the confirm dialog, lazy frames and infinite scroll) loads the first time its markup is on the
page, on the first load or from a Turbo visit, frame, stream or script, as controllers do. A press
or keystroke on that markup while its module is still on the way is held and dispatched once it has
started, and a lazy frame's request waits for it. A system test can wait for what the page has
asked for:
`await page.evaluate(() => import("lostcoords/ui").then((ui) => ui.started()))`.

The engine pins its controllers under your `controllers/*` key, so the loader
registers them as `lc-dialog`, `lc-menu` and so on, each fetched the first time its
`data-controller` appears. A file of yours with the same name, such as
`app/javascript/controllers/lc_dialog_controller.js`, replaces the kit's, and so does a `pin` of
yours. To fetch a page's modules in one round trip, see
[Load a page's modules at once](#load-a-pages-modules-at-once).

The gem's modules have no comments, a third fewer bytes over the network; the
[repository's](https://github.com/lostcoords/ui/tree/main/app/javascript/lostcoords/ui) have
them, for reading one.

Render two things once in the layout, before `</body>`:

```erb
<%= lc_toast_region %>
<%= lc_confirm_dialog %>
```

A page with keyboard shortcuts also renders `<%= lc_hotkeys_dialog %>` there (see Hotkeys).

Translations live under `lostcoords.ui.*` in English, Japanese and Spanish; a locale file of yours
overrides any of them, and a locale the kit doesn't ship reads in English.

### Only the components you render

An app that renders only some components can import only their stylesheets. Name them by helper in
`config/application.rb`, and import the file `bin/rails tailwindcss:build` writes from that list
instead of `lostcoords_ui.css`:

```ruby
# config/application.rb
config.lostcoords_ui.components = %i[lc_button lc_card lc_dialog lc_form_with lc_input]
```

```css
/* app/assets/tailwind/application.css, in place of lostcoords_ui.css */
@import "../builds/tailwind/lostcoords_ui_components.css";
```

It holds the theme, the base and the utilities, and the stylesheets of those components and of
everything they render (`lc_dialog`'s close button, and its sheet below `sm`), in the full
stylesheet's order. The default, `:all`, writes every one, and `lostcoords_ui.css` stays the whole
stylesheet. `bin/rails lostcoords_ui:used_components` prints the list for the app's views, helpers,
components and scripts: the helpers they call, the form builder's controls and the `lc-*` classes
they write. A test keeps the list whole as the app grows:

```ruby
# test/lib/ui_stylesheet_test.rb, with Lostcoords::Ui::Test::StylesheetAssertions included
test("the stylesheet holds every component the app renders") { assert_lc_components(root: Rails.root) }
```

It fails with each stylesheet the app's source asks for that the list leaves out, and the helper
that brings it in. sagyocafe's source leaves out 23 of the 58 component stylesheets: 39 to 32 KB
gzipped.

## How it is styled

Every element the kit renders carries an `lc-*` class, such as `lc-button lc-button--secondary`,
and every part a `data-slot`. The rules sit in the cascade layer `components.lc`, below your own
component rules and below every utility. So:

- a utility you pass wins without `!important`: `lc_button "Save", class: "w-full"`. It changes
  only what it sets: an `lc_card` is already a flex column, so `class: "flex items-center"` keeps
  the column, and a row of children needs `flex-row`;
- your stylesheet can restyle a part: `[data-slot="dialog-header"] { … }`;
- the kit needs no Tailwind scan of the gem, and no typography plugin for `lc_prose`.

For markup of your own, write the classes: `<a class="lc-link lc-link--primary">`. `lc_tw("p-4",
extra)` merges utility classes for your own elements, later classes winning.

Options share one vocabulary. A look is `variant:`, a colour role `tone:` (the resting one is
`:default`), a scale `size:`. A state takes its ARIA name: `pressed:`, `selected:`, `checked:`,
`current:`. A part's attributes are `<part>_attributes:`, such as `trigger_attributes:` or
`input_attributes:`. Everything else you pass is an HTML attribute of the root element. An option
that 0.18.0 renamed raises with its replacement.

### Theming

Colours use [shadcn/ui](https://ui.shadcn.com/docs/theming) names, so a shadcn or tweakcn theme
drops in. Dark mode is `data-theme="dark"` on `<html>`. Override any of these after the import:

```css
:root {
  --primary: oklch(46% 0.14 155);
  --radius: 0.625rem; /* every corner scales from this */
}

html[data-theme="dark"] {
  --primary: oklch(75% 0.14 155);
}
```

People choose light, dark or system (the device's appearance) with `lc_theme_switcher`, and
`lc_theme_script` applies the stored choice before the first paint:

```erb
<%# in <head>, before the stylesheet %>
<%= lc_theme_script %>

<%= lc_theme_switcher %>
```

The switcher is a segmented `lc_toggle_group` of native radios (`icon_only: true` for a header),
or with `variant: :menu` one icon button that shows the choice's icon and opens the three as an
`lc_menu` of radios. `variant: :toggle` is one icon button, "Dark theme", that flips light and dark
in a press: `aria-pressed` while the page is dark, a moon while it is light and a sun while it is
dark. `variant: :switch` is the same choice as a switch row inside an `lc_menu` of yours.
A choice applies with no transition running while the colours change, is stored in
`localStorage` (`storage_key:`, `"lostcoords_ui:theme"` by default) and dispatches
`lc-theme:change` with `{ choice, theme }` from the switcher, for an app that also saves it on
the server; `lc_theme_script(choice:)` and `lc_theme_switcher(value:)` take the saved choice
back. While the choice is system the page follows the device. `<html>` keeps `data-theme`
(`light` or `dark`) and `data-lc-theme-choice` through Turbo visits and morphs, and the kit
writes either only when it changes. A control of your own calls `setTheme("dark")` from
`lostcoords/ui/helpers/theme`. The script takes the request's CSP nonce.

```erb
<%= lc_theme_script default: :light, force: (:light if public_page?), dark_reader: true %>
```

`default: :light` (or `:dark`) is the theme of a person who has never chosen: the page doesn't
follow the device until they choose system. `force:` is the page's own theme whatever the choice,
a light-only public site: it renders `<meta name="lc-theme">`, which a Turbo visit brings and takes
away with the page's `<head>`, so the choice comes back on the next page that has none.
`dark_reader: true` turns the dark theme on while Dark Reader darkens the page
(`data-darkreader-scheme="dark"` on `<html>`).

An image only one theme shows, such as a dark logo hidden and lazy in the light theme, carries
`data-lc-theme-asset="dark"` (or `"light"`). A pointer over a switcher, or focus in one, starts
loading them, and a switch into their theme waits until they have decoded, a second at most, so
the logo is never blank for a round trip.

A server that keeps the choice itself and caches one page for every reader renders it with no
script: `<html data-theme="system" data-lc-theme-choice="system">` (or `light`, `dark`). The kit's
dark tokens and the `dark:` variant answer `data-theme="system"` on a dark device, and the
switchers keep writing `system` for system, so the stylesheet follows the device. Your own dark
tokens take the same selector with the `lc-dark-tokens` variant:
`html { @variant lc-dark-tokens { --brand: …; } }`.

A page that colours the browser's bars with a pair of `theme-color` metas gets the chosen theme's
colour; while the choice is system each meta keeps its own `media`:

```erb
<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#151515" media="(prefers-color-scheme: dark)">
```

Or one meta takes the page's own background in every theme, with no colour kept twice:
`<%= lc_theme_color_meta_tag %>` (`content:` is what it shows before the script reads the page).

The neutral roles come from one gray scale, `--lc-gray-1` to `--lc-gray-12`
([Radix gray](https://www.radix-ui.com/colors), in OKLCH), which dark mode swaps for its dark steps.

| Setting | Default | Drives |
| --- | --- | --- |
| `--background` `--foreground` | white, gray 12 | page and body text |
| `--card` `--card-foreground` | gray 2 | cards |
| `--popover` `--popover-foreground` | page background | menus, popovers, dialogs |
| `--primary` `--primary-foreground` | near black, white | primary actions, links, selection, focus |
| `--secondary` `--secondary-foreground` | gray 4 | secondary buttons, chips and select triggers, one step above `--accent` |
| `--muted` `--muted-foreground` | light gray, mid gray | subtle fills; secondary text, hints, placeholders |
| `--accent` `--accent-foreground` | gray | hovered rows and menu items, inline code |
| `--destructive` `--success` `--warning` | | status; soft fills such as `bg-success-soft` are generated |
| `--border` `--input` `--ring` | gray 6, gray 9 (dark: halfway to the next step), `--primary` | dividers (drawn one device pixel thick, see `--lc-hairline`), field borders (3:1 against the page and a card), focus ring |
| `--lc-toggle-track` `--lc-toggle-edge` | a 6% text tint, a 56% text tint | the segmented control's track, a step darker than its surface; the selected segment's edge, 3:1 against the track |
| `--lc-hairline` | `1px`, `0.5px` on 2x screens | the width of borders, tables, tab bars and the `lc-hairline` utilities (`lc-hairline-t`, `-b`, `-s`, `-e`) |
| `--radius` | `0.5rem` | `rounded-sm` to `rounded-3xl` and `rounded-pill`; the default keeps Tailwind's own sizes |
| `--font-sans` `--font-display` `--font-mono` | system | font families |
| `--font-eyebrow` | `var(--font-mono)` | eyebrow text; Japanese eyebrows use `--font-sans` |

Spacing has names: `tight`, `related`, `heading`, `content`, `inset`, `section` and `gutter`
(`gap-related`, `p-inset`), and controls come in three heights, `control-sm`, `-md` and `-lg`
(32, 40 and 48px), the same on every pointer. On a touch screen a control smaller than `target`
(44px) is hit over an invisible layer that size, and rows and fields grow to it. A surface that holds kit components sets
`--lc-surface` to its own colour, so cutouts and sticky parts match it. The
[theming guide](https://ui.lostcoords.com/theming) lists every setting.

Motion follows the device's reduced-motion setting, and an app's own: `<html data-motion="reduced">`
stops the kit's movement (`motion-safe:` and `motion-reduce:`, the kit's and the app's, answer
it), and `data-motion="none"` also sets the kit's timings (`--lc-motion-*`, the sheet's) to `0s`.
Any other value, `system` say, leaves it to the device, and a device that asks for reduced motion
keeps it whatever the app's setting. The kit's scripts read both through `prefersReducedMotion()`.
A spinner keeps turning everywhere: a still one reads as a page that has hung.

## Components

| | helpers |
| --- | --- |
| Actions | `lc_button`, `lc_button_link_to`, `lc_button_to`, `lc_icon_button` (and `_link_to`, `_to`), `lc_split_button`, `lc_copy_button`, `lc_link` |
| Forms | `lc_form_with`, `lc_field`, `lc_fieldset`, `lc_error_summary`, `lc_input`, `lc_textarea`, `lc_select`, `lc_select_trigger`, `lc_checkbox`, `lc_radio`, `lc_switch`, `lc_choice_group`, `lc_toggle`, `lc_toggle_group`, `lc_file_drop`, `lc_emoji_picker`, `lc_theme_switcher`, `lc_form_steps`, `lc_avatar_upload`, `lc_rating`, `lc_tag_input`, `lc_combobox` |
| Display | `lc_card`, `lc_alert`, `lc_badge`, `lc_avatar`, `lc_avatar_stack`, `lc_icon`, `lc_icon_badge`, `lc_empty_state`, `lc_spinner`, `lc_skeleton`, `lc_table`, `lc_description_list`, `lc_list_group`, `lc_list_row`, `lc_list_choice`, `lc_list_field`, `lc_row_link`, `lc_lazy_frame`, `lc_infinite_scroll`, `lc_reorder`, `lc_kbd`, `lc_separator`, `lc_carousel`, `lc_progress`, `lc_meter`, `lc_reveal` |
| Navigation | `lc_app_header`, `lc_dock`, `lc_nav_list`, `lc_tabs`, `lc_toc`, `lc_breadcrumb`, `lc_skip_link`, `lc_search`, `lc_docs_shell`, `lc_pager`, `lc_view_transition_meta_tag`, `lc_stepper`, `lc_pagination` |
| Overlays | `lc_dialog`, `lc_sheet`, `lc_confirm_dialog`, `lc_modal_frame`, `lc_menu`, `lc_popover`, `lc_tooltip`, `lc_toast`, `lc_picker_panel`, `lc_collapsible`, `lc_glass`, `lc_hotkeys_dialog`, `lc_snap_sheet` |
| Layout and text | `lc_container`, `lc_section`, `lc_section_header`, `lc_stack`, `lc_inline`, `lc_columns`, `lc_split`, `lc_heading`, `lc_text`, `lc_prose` |

A compound helper yields a builder for its parts:

```erb
<%= lc_dialog id: "new-project", title: "New project", label: "New project" do |dialog| %>
  …
  <%= dialog.footer do %>
    <%= dialog.close %>
    <%= lc_button "Create", type: :submit %>
  <% end %>
<% end %>
```

### Forms

`lc_form_with` is `form_with` with the kit's builder, so `form.text_field`, `form.select`,
`form.check_box` and the rest render kit controls. `form.field` adds the label, hint and the
attribute's errors around one:

```erb
<%= lc_form_with model: @project do |form| %>
  <%= form.error_summary %>
  <%= form.field :name, hint: "Shown to everyone in the group" %>
  <%= form.field :currency, as: :select, choices: Currency.codes %>
  <%= form.emoji_picker :icon, label: "Icon", quick: %w[✨ 🍣 ☕] %>
  <%= form.submit %>
<% end %>
```

- **Errors.** A field's error is linked to its control with `aria-describedby` and starts with a
  hidden "Error: ". It is not a live region: `form.error_summary` (or `lc_error_summary`) is the one
  alert, focused after a failed submit, with a link to each control.
- **Disabled.** `disabled: true` is the native state. `aria: { disabled: true }` keeps the control
  focusable, for a Save button that explains itself; the kit greys it and blocks its click.
- **Inputs.** `lc_input(type:)` sets the keyboard, autocomplete and spelling defaults a type wants;
  `numeric: :integer` or `:decimal` types a number as text. `icon:`, `leading:` and `trailing:` sit
  inside the field, whose wrapper takes `wrapper_attributes:`.
- **Dates and times.** `type: :date`, `:time`, `:"datetime-local"` and `:month` take a `Date` or
  `Time` for `value:`, `min:` and `max:`, and a value outside them is marked once the person has
  changed it. The browser shows the value in the person's own regional format and opens its own
  calendar (Firefox and Safari show a month field as text). `format: :long` writes the value out
  under the field in `I18n.locale` as it changes, such as 2026年12月10日 (`:short`, `:medium`,
  `:long` or `:full`, as `Intl.DateTimeFormat` names them). A calendar popover of the kit's own is
  not built yet.
- **A value that opens a chooser** is `lc_select_trigger`; in an `lc_field` it is named by the
  field's label and its own value.

#### Live validation

`lc_form_with(validate: true)` checks a field on the server as a person leaves it after a change
(`validate: :input` checks as they pause typing, after `data-lc-validate-delay` milliseconds, 400 by
default). The form posts itself with `X-Lc-Validate` naming the changed fields and `X-Lc-Touched`
every field changed so far. The action renders the form again without saving:

```ruby
def create
  @project = Project.new(project_params)
  return render :new, status: :unprocessable_content if lc_validating?(@project) || !@project.save

  redirect_to @project
end
```

`lc_validating?(*records)` validates the records it is given and says whether the request only
validates. While it does, the form builder shows errors only for the touched fields
(`lc_touched_fields`). The kit morphs only the changed fields' groups from the answer and keeps
every value, the focus and the caret. An error that the answer makes appear is said once in a
polite status region (`data-lc-validate-status`), not again while it stays. An error summary on
the page drops the errors the answer no longer lists, and goes when none is left. It sends one
request at a time, without files, and a real submit cancels it. The form has `data-lc-validating`
while a request runs, and dispatches `lc-validate:start` (cancelable) and `lc-validate:end` with
`{ names, success, response, error }`. It needs Turbo 8.0.18 or newer, which made
`Turbo.morphElements` public.

#### Unsaved changes and drafts

`lc_form_with(warn_unsaved: true)` asks before a person leaves with changes the form hasn't saved:
the browser asks before the page unloads, and `lc_confirm_dialog` asks before a Turbo visit, Back
and Forward among them: the address goes back to the form's page while it asks, and Leave takes
the step again. A string is your own question. The form has `data-lc-dirty` while a value differs from its initial
one, and from the start when it renders with the model's errors. It dispatches `lc-unsaved:change`
with `{ dirty }`. It stops asking while it submits, and after Turbo says it saved. A GET submit,
such as a lookup button with `formmethod="get"` into a frame, saves nothing: the changes still
count.

In a dialog (`lc_dialog` or `lc_sheet`), the form also asks before the dialog closes with changes,
by Cancel, the cross, Escape, the backdrop or a swipe: `lc_confirm_dialog` asks "Discard your
changes?" (`data-lc-warn-unsaved-discard`, or your string), and Discard puts the form back as it
rendered and closes the dialog. A submit that closes the dialog doesn't ask. The sheet dispatches
a cancelable `lc-sheet:beforeclose` with `{ value }` before every close, which your own code can
use the same way.

`draft: true` keeps the changed values in the tab's `sessionStorage`, keyed by the page's URL and
the form's id. It puts them back when the person comes back to the page: Back or Forward, a reload
or a Turbo restoration visit. A fresh visit drops the draft. It dispatches `lc-draft:restore` with
`{ names }`. A save clears the draft, and so does confirming Leave. Password and file fields are
never kept.

A hidden field counts only when a control keeps its value there: a combobox's choice and a tag
input's tags change the form, go into its draft and come back with their labels. Every other hidden
field, such as the CSRF token or `_method`, is no change and never kept. Such a control marks its
root with `data-lc-value`, the values it rendered as a JSON array, and each hidden input may carry
`data-lc-label`, the text it shows; it dispatches `input` and `change` from a hidden input when its
value changes.

A control of your own (a currency picker, an amount split) takes part the same way. Its root is a
hidden input, or an element around several: `form.hidden_field :currency, track: true` renders one
with its `data-lc-value`. Your script writes the inputs and dispatches `change` from one of them.
A draft puts the values, names and labels back into the root's hidden inputs in order, adding
inputs for more values and removing the rest, and dispatches `input` and `change`.

```erb
<%= form.hidden_field :currency, track: true, data: { currency_picker_target: "value" } %>
<div data-lc-value="<%= @note.picks.map(&:id).to_json %>">
  <% @note.picks.each do |pick| %><%= hidden_field_tag "picks[]", pick.id, data: { lc_label: pick.word } %><% end %>
</div>
```

Known limits: a link that navigates a Turbo frame doesn't ask, and after Leave the visit runs again
as an advance, even when the link asked to replace.

### Avatar upload

```erb
<%= lc_form_with model: @user do |form| %>
  <%= form.avatar_upload :avatar, person: @user.name, remove: :remove_avatar, direct_upload: true %>
<% end %>
```

The avatar, a button that picks a photo, and the whole control a drop target for one. A photo
opens a crop dialog in the avatar's round shape: drag, pinch or scroll to fit it, or use the arrow
keys, `+` and `−`, and the zoom slider. Use photo draws the crop to a canvas (`crop_size:`, 512
pixels square by default, never scaled up) and puts that image in the file input in place of the
picked file, so the server gets a small square WebP (a JPEG where the browser writes no WebP) with no EXIF data and
needs no image processing to crop it. Active Storage's direct upload sends whatever file the input
holds when the form submits, so it uploads the crop. The photo is the attachment once saved, or
`src:`. `remove:` is a checkbox that hides the photo and asks the server to purge it:

```ruby
class User < ApplicationRecord
  has_one_attached :avatar
  attribute :remove_avatar, :boolean
  after_save { avatar.purge_later if remove_avatar }
end
```

Without JavaScript the input uploads the photo as picked. A crop dispatches
`lc-avatar-upload:change` with `{ file }`. The input's own `input` and `change` fire when Use photo
puts the crop in it, not when the photo is picked, and the crop's sliders keep theirs to
themselves, so a form that saves on change (`data-lc-autosubmit`) saves the crop and nothing before
it.

A profile page usually wants the camera on the avatar, the member's colour until there is a photo,
and a save as soon as the photo changes:

```erb
<%= lc_form_with model: @user, auto_submit: true do |form| %>
  <%= form.avatar_upload :avatar, person: @user.name, color: @user.avatar_color, size: :"2xl",
        trigger: :badge, remove: :remove_avatar, remove_confirm: "Remove your photo?",
        initials_from: "user_name", rotate: true %>
  <%= form.field :name, id: "user_name" %>
<% end %>
```

- `trigger: :badge` puts a camera badge on the avatar that picks a photo. With a photo and
  `remove:`, it opens a menu of Change photo and Remove photo instead; `remove_confirm:` asks first,
  in `lc_confirm_dialog`. `trigger: false` renders no trigger: a `<label for>` the input (its id is
  `input_attributes[:id]`, or the attribute's field id), or any element inside the control with
  `data-action="lc-avatar-upload#choose"`, opens the file picker.
- Without a photo the avatar shows `initials:` (or `person:`'s) on `color:`, and
  `avatar_attributes:` reach `lc_avatar`. A block renders the avatar in place of the kit's, such as
  a colour picker's button around an `lc_avatar`; the photo goes inside the first
  `[data-slot=avatar]`.
- Colour swatches: a radio (or a select) inside the control with
  `data-action="lc-avatar-upload#color"` fills the avatar with its `data-lc-avatar-color`, or its
  value, and gives it the ink in `data-lc-avatar-ink`, for a light colour.
- `initials_from:` names a text field whose value the initials follow as it is typed, by
  `lc_avatar`'s rule; a blank field brings back the initials the avatar was rendered with.
  `lc-avatar-upload:initials` fires first with `{ name, initials }`; set `event.detail.initials`
  for the app's own rule. An image avatar takes the name as its accessible
  name; a control named after its initials ("AR, avatar colour") gets the new ones.
- `rotate: true` adds Rotate left, Rotate right and a straighten slider (±45°) to the crop. The
  square shrinks as the photo straightens, so it never shows past the photo's edge.

### A form in steps

```erb
<%= lc_form_with model: @signup do |form| %>
  <%= lc_form_steps id: "signup", label: "Sign-up progress", submit: "Create account" do |steps| %>
    <%= steps.step "Account" do %>
      <%= form.field :email, as: :email_field, required: true %>
    <% end %>
    <%= steps.step "Profile" do %>
      <%= form.field :name, required: true %>
    <% end %>
  <% end %>
<% end %>
```

Each step is a fieldset, shown one at a time under an `lc_stepper`. Next checks the step's fields
with the browser's own constraint validation (`required`, `type`, `minlength`, `pattern`) and
stops at the first that fails; Back keeps every value, because the hidden steps stay in the form.
Enter in a field of a middle step presses Next. The URL's hash names the step (`#signup-2`), so a
reload opens on it, as far as the steps before it are valid. A response whose fields are
`aria-invalid` opens on the first step that has one, or `current:` names the step. Without
JavaScript the form is one long form with every step showing. A step change dispatches
`lc-form-steps:change` with `{ index, id }`, the step shown `lc-form-steps:shown` and the step
left `lc-form-steps:left`, each from its fieldset with the same detail. An input method's Enter,
which confirms Japanese or Chinese text, is left alone.

A disabled step (`disabled: true` on `steps.step`) is passed over by Next, Back and the stepper,
and leaves the stepper, whose numbers close up. `skip_if:` takes a CSS selector and disables the
step while it matches inside the form, so a step that doesn't apply neither stops Next nor submits
its fields. `steps.echo "order[address]"` shows what a field holds as a person reads it (a choice's
label, an option's text, a combobox's label, the text typed), filled in as each step shows, for a
confirm step; `blank:` is what it says with no answer, and `filled:` replaces the answer, as "Yes".
A button marked `data-lc-step-enter` in a step is what Enter in its fields presses, such as a
postcode lookup.

```erb
<%= steps.step "Address", skip_if: "#order_pickup:checked" do %>…<% end %>
<%= steps.step "Confirm" do %>
  <%= steps.echo "order[address]", blank: "None: you pick it up" %>
<% end %>
```

`lc_stepper` on its own marks where a person is in a sequence: `current:` takes an index, a value or
a title, the steps before it are done and the current one carries `aria-current="step"`.

### Reorder a list

```erb
<%= form_with url: member_order_path, method: :patch do %>
  <%= lc_reorder id: "members", label: "Members", name: "member_ids[]", submit: true do |list| %>
    <% @members.each do |member| %>
      <%= list.item member.name, value: member.id, subtitle: member.email %>
    <% end %>
  <% end %>
<% end %>
```

Each row has a handle. A mouse, a finger or a pen drags it, and the list scrolls while the row is
held near the top or bottom of what scrolls it. From the keyboard the handles are one Tab stop
that the arrow keys move along; Space picks a row up, the arrow keys, Home and End move it, Space
drops it and Escape puts it back, and each step is read out. The rows' hidden fields (`name:`) are
the order, so the form sends the ids in their new order: `params[:member_ids].each_with_index { |id,
position| … }`. `submit: true` submits that form through Turbo after each move; without it the
order goes with the form's own submit. A move dispatches `lc-reorder:change` with `{ item, from,
to, order }`.

```erb
<%= lc_reorder id: "dictionaries", label: "Dictionaries", name: "dictionary_ids[]", url: dictionary_order_path do |list| %>
  <% @dictionaries.each do |dictionary| %>
    <%= list.item dictionary.title, value: dictionary.id do %>
      <div class="flex items-center gap-related">
        <%= list.handle %> <%= dictionary.title %>
        <%= lc_button_to "Remove", dictionary_path(dictionary), method: :delete, variant: :ghost, size: :sm %>
      </div>
      <%= lc_reorder id: "dictionary-#{dictionary.id}-languages", label: "Languages", name: "languages[]",
            url: dictionary_languages_path(dictionary), orientation: :horizontal do |chips| %>
        <% dictionary.languages.each { |language| chips.item language.name, value: language.code } %>
      <% end %>
    <% end %>
  <% end %>
<% end %>
```

`url:` sends the order from a hidden form of the list's own after each move (`method:`, `:patch`
unless given), so the list needs no form around it and its rows can hold forms of their own. An
item whose block calls `list.handle` is a row of your own, with the handle where you put it.
`orientation: :horizontal` lays the items along a line that wraps, as chips: the left and right
arrows move them (flipped in right-to-left text), and a drag follows the pointer both ways. A list
can sit in another's row; each moves and sends only its own items.

### The emoji picker

```erb
<%= lc_emoji_picker name: "group[icon]", label: "Icon", value: @group.icon,
      quick: %w[✨ 🍣 ☕], recent: current_user.recent_emoji, recent_scope: "groups" %>
```

`quick:` are native radios, so the field works without JavaScript and resets with its form. A
button after them opens every emoji in a panel with search (English, Japanese and romaji), category
tabs and skin tones; the trigger shows the picked emoji and is named "Icon: sushi". `recent:` lists
emoji used lately and `recent_scope:` remembers them in the browser. `auto_submit: true` submits
the form on a choice, `size: :lg` widens the panel, and `trigger_attributes:` and
`panel_attributes:` reach those parts. A choice dispatches `lc-emoji-picker:change` with
`{ value }`. The engine serves the catalog at `/lostcoords/ui/emoji/<locale>/<version>`, cached for
good; `catalog_url:` points at a copy of your own. The data is `Lostcoords::Ui::EmojiCatalog`.

`lazy: true` starts the picker's controller on first use: the page fetches its code, with the
catalog picker's, at the first press, focus or change inside it rather than with the page, and the
press that started it opens the panel or picks the choice once the code has arrived. Use it
wherever nothing reaches the controller at load. It is opt-in because it renders
`data-lc-lazy-controller` in place of `data-controller`, so an outlet that reads or sets the
picker's `value`, a `[data-controller~=lc-emoji-picker]` selector or
`getControllerForElementAndIdentifier` finds no controller until someone uses the picker. The
controller dispatches `lc-emoji-picker:connect` as it connects.

A picker of your own renders `lc_picker_panel` and extends `CatalogPicker`
(`lostcoords/ui/helpers/catalog_picker`), which opens the panel, loads the catalog, searches it and
moves through the options.

### Ratings, tags, keys and carousels

```erb
<%= lc_rating name: "review[stars]", label: "Your rating", value: @review.stars, clearable: true %>
<%= lc_rating value: place.average_rating %>   <%# reads "4.5 out of 5" %>

<%= lc_field label: "Tags", id: "place-tags" do |field| %>
  <%= lc_tag_input name: "place[tags]", value: @place.tags, suggestions: Tag.names, max: 5, **field %>
<% end %>

<%= lc_form_with model: @review do |form| %>
  <%= form.rating :stars, clearable: true %>
  <%= form.field :tags, as: :tag_input, suggestions: Tag.names %>
<% end %>

<%= lc_kbd "mod+k" %>   <%# ⌘ K on a Mac or an iPhone, Ctrl K elsewhere %>
<%= lc_separator "or" %>
```

- **`lc_rating`** with `name:` is a fieldset of native radios, one per star: arrow keys choose,
  it submits and resets with its form and needs no JavaScript. `clearable: true` adds a choice of
  no stars that submits `""`. Without `name:` it shows `value:`, filled to the fraction.
  `--lc-rating-color` fills the stars.
- **`lc_tag_input`** adds a tag on Enter, a comma or a pasted list, removes the last on Backspace
  in the empty field, and refuses a repeat or one past `max:`, saying why. Each tag submits as
  `place[tags][]`. Without JavaScript it is one text field of the tags separated by commas, which
  submits as one value, so split what arrives:
  `params[:place][:tags].flat_map { it.split(",") }.map(&:strip).compact_blank.uniq`.
- **`form.rating`** and **`form.tag_input`** take the name, value and errors from the model, the
  rating's legend from the attribute's label; `form.field(:tags, as: :tag_input)` adds the label,
  hint and errors around the tags. The model's tags can be an array or a comma-separated string.
- **`lc_kbd`** renders both names of a modifier; `html[data-lc-platform="apple"]` shows the Apple
  one. Render that attribute yourself from the request to have it before the first paint.
- **`lc_separator`** is an `<hr>`, or `role="separator"` when vertical (`orientation: :vertical`)
  or labelled; `decorative: true` draws the same line for the eye only. `tone:` (`:primary`,
  `:success`, `:warning`, `:destructive`) draws the line and its label in that ink, such as
  `lc_separator "New", tone: :primary` above what arrived since the last visit.
- **`lc_collapsible group: "faq"`** on several makes an accordion (`<details name>`): opening one
  eases the open one shut. `indicator: :chevron, indicator_position: :start` puts the chevron
  before the title, pointing along the line while shut and down while open.
- **`lc_carousel`** is a row that scrolls and snaps to each `carousel.slide`, with previous, next
  and a dot per slide, in the reading direction. It never moves on its own. A slide is
  `--lc-carousel-slide-size` of the row (100%), with `--lc-carousel-gap` between; each change
  dispatches `lc-carousel:change` with `{ index }`. The arrow keys move it anywhere in the carousel
  but a field, and a slide wholly out of view is `inert`, so Tab reaches only what the reader sees.
  `start: 2` opens at the third slide, `dots: false` leaves the dots out and `counter: true` shows
  "3 / 12". A thumbnail with `data-lc-carousel-show="<the carousel's id>"` and
  `data-lc-carousel-index="3"` shows that slide when pressed, even in a dialog the same press opens
  with `data-lc-dialog-open`.

### The combobox

```erb
<%= lc_field label: "Paid by", id: "payer" do |field| %>
  <%= lc_combobox name: "expense[payer_id]", choices: @group.members.map { [ it.name, it.id ] },
        value: @expense.payer_id, **field %>
<% end %>

<%= form.field :cafe_id, as: :combobox, src: cafes_search_path, value: [ @visit.cafe&.name, @visit.cafe_id ] %>
```

A text field that suggests options as the person types, after the ARIA combobox: the arrows,
Home and End mark an option (`aria-activedescendant`), Enter chooses it, Escape closes the list and
then clears the field, and Tab moves on without choosing. Keys during a Japanese IME composition
are left to it. The chosen value goes into a hidden input under `name:`, and the field shows its
label. `choices:` are filtered in the browser, by their label and `keywords:`; without JavaScript
they are a native select. With `src:` the field loads that URL into a Turbo frame with the text in
`q` (`param:`) once typing pauses, and a newer query cancels the one in flight; the list is
`aria-busy` meanwhile, and says so when nothing matches or the request fails. Without JavaScript
it is a text field that sends what was typed. The server answers with the options alone:

```erb
<%# cafes/search.html.erb, rendered with layout: false %>
<%= lc_combobox_results do %>
  <% @cafes.each do |cafe| %>
    <%= lc_combobox_option cafe.name, cafe.id, detail: cafe.area %>
  <% end %>
<% end %>
```

`free_text: true` keeps text that matches no option and sends it as the value. `multiple: true`
shows each choice as a chip with a remove button (Backspace in an empty field removes the last) and
sends them as `name[]`. A choice dispatches `lc-combobox:change` with `{ value, label }`, or
`{ values }`, and a `change` event from the hidden input. A change made by choosing an option also
carries `option`, the element, and `data`, its own `data-*` attributes, so a choice can fill other
fields without asking the server again; any other change has `option: null` and `data: {}`.

```erb
<%= lc_combobox_option card.front, card.id, data: { reading: card.reading } %>
<%# lc-combobox:change → detail.data.reading %>
```

### Pagination

```erb
<%= lc_pagination @pagy %>
<%= lc_pagination(page: 3, pages: 12) { |page| projects_path(page:) } %>
<%= lc_pagination page: 3, pages: 12, url: projects_path(page: "{page}") %>
```

A labelled `<nav>` of numbered links between previous and next, with gaps, the current page marked
`aria-current="page"`. It reads a Pagy object without depending on Pagy: `page`, then `last` (or
`pages`), its `slots:` option and, with no block or `url:`, `page_url(n)` (Pagy 43); give Pagy 9 a
block. `slots:` (7) sets how many places the numbers and gaps take. While the nav is narrow it shows
previous, "Page 3 of 12" and next; from the `@md` container width the numbers, and from `@xl` the
words beside the arrows. One page renders nothing. `lc_pager` stays for a guide's previous and next
chapters.

### Progress and meter

```erb
<%= lc_progress label: "Uploading photos", value: 40 %>
<%= lc_progress label: "Preparing your export" %>   <%# no value: indeterminate %>
<%= lc_meter label: "Food", value: 42_000, max: 60_000, low: 45_000, high: 55_000, optimum: 0,
      value_text: "¥42,000 of ¥60,000" %>
```

The browser's own `<progress>` and `<meter>`, named by the label above them, with the percentage (or
`value_text:`) at the end of the label's line; they look the same in Chromium, Safari and Firefox.
A progress bar takes `tone:` (`:success`, `:warning`, `:destructive`) and `size:`; without `value:` a
stretch of fill sweeps across it, and holds still under reduced motion. A meter's `low:`, `high:`
and `optimum:` are the browser's, and they colour the fill: success in the best range, warning
beside it, destructive beyond. In forced colours every fill is Highlight. `hide_label: true` leaves
the label off the line, for a bar whose name its row already shows; a screen reader still names the
bar by it.

### Overlays

Everything that opens is in the browser's top layer, so nothing needs a `z-index`:

- `lc_dialog`, `lc_sheet`, `lc_confirm_dialog` and `lc_picker_panel` are modal `<dialog>`s. Below
  the `sm` breakpoint a dialog is a sheet on the bottom edge that swipes away; `detents:
  %i[medium large]` gives it two heights and a grabber. `kind: :context` opens a compact dialog
  beside its trigger. `side: :start` or `:end` makes it a drawer at every width, phones too: the
  screen's full height against that edge, `sm` wide unless `size:` says, sliding in from it (fading
  under reduced motion). `lc_confirm_dialog` renders without its sheet controller; the first
  confirm attaches it, so a page that asks nothing loads none of the sheet's code.
- `lc_menu`, `lc_popover`, the menu of `lc_split_button` and `lc_tooltip` are `popover="manual"`
  panels, placed beside their trigger and flipped when they don't fit. A panel is open while it
  matches `:popover-open`, a dialog while `[open]`. Each menu and popover is a Stimulus controller
  by default, as in 0.22; turn on `delegated_panels` (below) to run them all from the document
  instead, as tooltips are, so a list with two menus a row costs no controller each.
- `lc_toast` shows in `lc_toast_region`, which climbs above an open dialog. A toast leaves after 5
  to 10 seconds by its length; a destructive one stays until closed.

One dismiss stack orders them all: Escape, the Back button and a press outside close the overlay
opened last, and only that one. A closed overlay hands focus back to what opened it. While a modal
is open the page behind can't scroll (`html[data-lc-scroll-lock]`) and doesn't move.

From your own controller:

```javascript
import { openDialog, closeDialog, registerDialog } from "lostcoords/ui/helpers/dialog"
import { registerDismissable } from "lostcoords/ui/helpers/dismiss_stack"

openDialog(dialog, { close: () => this.askToDiscard() }) // shows it and joins the stack
await closeDialog(dialog) // settles once it has left

// A dialog the kit opened as it arrived: this close now decides for Escape, the backdrop, a swipe
// and its ✕, which asks through requestClose().
registerDialog(dialog, { close: () => this.askToDiscard() })

const release = registerDismissable({ element: panel, close: () => this.hide() })
```

`lc-dialog:open` and `:close`, `lc-menu:open`, `:close` and `:choose`, and `lc-popover:open` and
`:close` bubble from the element; `lc:modalchange` fires on the document when the top modal changes.

### Snap sheet

`lc_snap_sheet` is a sheet that stays on the bottom edge of a phone's screen over a full-screen
view, such as a map's results, and rests at `peek`, `half` or `full` (`data-snap`). A drag moves it
with the finger and lands on the nearest rest, carrying the finger's speed; at `full` its body
scrolls, and a pull down from the body's top takes the sheet down again. Its handle steps through
the rests from a tap, Enter or Space, and a Tab into its body opens it fully. From `until:` up
(`:sm` by default, `:md`, `:lg`) it is a plain element in your own frame; `until: false` keeps it a
sheet at every width. Give each rest's height in a length: `--lc-snap-sheet-peek`, `-half` and
`-full` (`6rem`, `50dvh` and the screen less its top edge by default). `lc-as-sheet:` styles the
element only while it is a sheet.

```erb
<%= lc_snap_sheet id: "results", until: :lg, snap: :half,
      class: "lg:h-full lg:overflow-y-auto [--lc-snap-sheet-peek:7rem] lc-as-sheet:shadow-none",
      handle_attributes: { aria: { label: "Resize the list" } },
      data: { action: "map:moved@window->lc-snap-sheet#settle", lc_snap_sheet_snap_param: "peek", lc_snap_sheet_from_param: "half" } do |sheet| %>
  <h2>12 cafés nearby</h2>
  <%= sheet.body do %>…<% end %>
<% end %>
```

Any element inside it moves it with `data-action="click->lc-snap-sheet#settle"` and
`data-lc-snap-sheet-snap-param="full"`; a `from` param (one rest or several) moves it only from
those, and no action moves it from `until:` up. `lc-snap-sheet:snap` bubbles with `{ snap }` on
each move. A Turbo refresh keeps the visitor's rest, and a visit that draws a sheet with the same
`id` starts the new one where this one was and slides it to its own rest. From your own code:

```javascript
import { isDrawnAsSheet, restingHeight } from "lostcoords/ui/helpers/snap_sheet"

if (isDrawnAsSheet(sheet)) map.setPadding({ bottom: restingHeight(sheet) })
```

`lc_menu` and `lc_popover` with `trigger: false` render only the panel, inside a host of yours
that carries `data-controller="lc-menu"` (or `lc-popover`), or `data-lc-menu` (`data-lc-popover`),
which runs it with no controller whatever the setting below. `lc_menu_trigger_attributes(id)` and
`lc_popover_trigger_attributes(id)` give any element the wiring the kit's own trigger gets, without
an id, so one host and one panel serve a whole list. The panel opens beside the trigger pressed, or
reached with Arrow Down, and moves to another trigger pressed while it is open;
`lc-popover:before-open` (`lc-menu:before-open`) names it as `opener`, to fill the panel for it:

```erb
<div data-lc-popover data-controller="credits" data-action="lc-popover:before-open->credits#fill">
  <% @places.each do |place| %>
    <%= lc_icon_button "Photo credit", icon: "camera", **lc_popover_trigger_attributes("credit", data: { credit: place.credit }) %>
  <% end %>
  <%= lc_popover id: "credit", label: "Photo credit", trigger: false do %><p data-credits-target="text"></p><% end %>
</div>
```

#### Menus and popovers without a controller each

Turn this on. Every `lc_menu`, `lc_popover`, `lc_split_button` and dock menu is a Stimulus
controller by default, as in 0.22: a page that repeats them (a menu and a popover on every row of
a list) connects two controllers a row. With the setting on, the kit marks their host
`data-lc-menu` or `data-lc-popover`, and one set of listeners on the document runs them all,
loaded the first time one is on the page; a menu costs nothing until it is pressed. Everything
else stays: the events, the targets, `aria-*`, and `data-action` methods (`click->lc-popover#close`
on a label of yours closes the popover around it, `click->lc-popover#toggleFromRow` on a row opens
its panel from a click anywhere but its controls).

```ruby
# config/application.rb
config.lostcoords_ui.delegated_panels = true
```

Before you turn it on, move code that reaches the controller:

1. A lookup, `application.getControllerForElementAndIdentifier(host, "lc-menu")` (or
   `"lc-popover"`), becomes `panelFor(element)` from `lostcoords/ui/helpers/panels`: the menu or
   popover around element, with the controllers' methods (`open()`, `close()`, `toggle()`,
   `isOpen`). It works with the setting off too, so make this change first and flip the setting
   after: `panelFor(this.element)?.close()`.
2. Code that needs the controller itself (a `[data-controller~=lc-menu]` selector, an outlet, a
   helper that waits for it to connect) keeps it on that one host: `wrapper_attributes: { data: {
   controller: "lc-menu" } }`, or `data-controller="lc-menu"` on a host of yours. A host with the
   controller is the controller's, whatever the setting.

A menu can load its items as it first opens: an `lc_lazy_frame` inside it sits on the menu's
columns, its skeleton lines shaped like items, and loads once the open menu shows it. Its answer is
a frame of `lc_menu_option`s. A menu opened from the keyboard before they arrive gives focus to the
first one that does, if focus is still on its trigger:

```erb
<%= lc_menu id: "link-file", label: "Link a file" do %>
  <%= lc_lazy_frame "linkable-files", src: linkable_files_path %>
<% end %>
```

In a menu, `lc_menu_option shortcut: "s"` shows the key your page binds to the same action at the
item's end, as `lc_kbd` draws it, and says it through `aria-keyshortcuts`; the kit doesn't bind it.

### Requests

`import "lostcoords/ui"` follows every Turbo request through listeners on the document:

- **Pending.** The link, form or Turbo frame whose request is in flight carries `data-lc-pending`,
  which `lc-pending:` styles, as in `lc-pending:opacity-60`. Turbo marks forms and frames
  `aria-busy` and links nothing. The button that sent a form keeps its focus while Turbo holds it:
  it is `aria-disabled`, not disabled.
- **Failures.** With `lc_toast_region requests: true` in the layout, a form, frame or visit whose
  request ends in a 5xx or gets no answer leaves the screen as it was, with what was typed, and the
  region shows one toast with Retry. A form or frame that left the page while its request ran (the
  next card took its place) still gets the toast, without Retry, since there is nothing to send
  again, and a toast whose form or frame leaves the page later goes with it. First the form, frame
  or `<html>` dispatches `lc-request:failed` with
  `{ kind: "server" | "network" | "throttled", status, url, retry, form }` (`retry` is `null` when
  there is nothing to retry; `form` is the form whose submission failed, also once it has left the
  page and the document dispatches the event, and `null` for a frame or a visit);
  `preventDefault()` keeps the toast away. A request with no answer that the region reports leaves
  no unhandled "Failed to fetch" rejection in the console, which Turbo's own handling would; without
  `requests: true` Turbo's is left as it is. While the browser is offline the region says so. A 4xx
  is the app's answer, and Turbo renders it; a form's or frame's 429 with no page of its own
  (`head :too_many_requests`) shows a toast that says to wait, without Retry. A
  frame answered without the frame becomes a visit: where a redirect led (a sign-in page) or what
  the frame's own load found (a 404 page, loaded in full). Any other answer to a form without its
  frame keeps the frame and shows the server toast. A stream that updates the region keeps the
  request toasts' template. `reportRequestFailure(element, { kind, status, url, retry })` reports a
  request of the app's own (a `fetch`) the same way.
- **Idempotency.** A form's Turbo submission by any method but GET sends an `Idempotency-Key`
  header, a random UUID. A request with no answer (or a 5xx) may have been saved all the same, so
  the form's next submission, by Retry or by Save pressed again, goes under the same key while
  nothing in it has changed; once the server answers below 500, or the form changes, the next one
  gets a new key. A create runs once only if the server honours the key: see the Requests guide.
  `data-lc-idempotency="false"` on a form sends no key.
- **Autosubmit.** `lc_form_with auto_submit: true` (`data-lc-autosubmit`) submits the form through
  Turbo as a field changes: 300 ms after the last key (`auto_submit: 500` waits longer), at once for
  a checkbox, radio or select. A change made while the form's request is in flight waits for its
  answer. A form isn't sent again while it holds what it last sent, unless that send failed: the
  same change made again after a failure goes. A morph leaves alone the focused field and any field changed since the last send. A field
  outside the form that names it with `form=` counts, and so does a `change` event your script
  dispatches from a field of the form, such as the hidden input a custom picker writes.
  `auto_submit: :change` sends a text field only once it changed, when it loses focus or on Enter,
  never while the person types, so a required field isn't saved half-typed or blank; a choice still
  goes at once. `auto_submit: :connect` sends the form once as it arrives on a page, in a frame or
  from a stream, as an action to resume after signing in; not when Back, Forward or a restoration
  visit brings the page back.
- **Optimistic.** `optimistic:` (`data-lc-optimistic`, JSON) names attributes to set as the form
  submits; `:scope` is the form, `":scope button"` is inside it, other selectors search the page,
  and `nil` removes. A morph keeps them while the request runs, and a second submit waits. If it
  fails, they and any checkbox, radio, select, text, number or range field still as sent go back
  to what the server last confirmed, the form dispatches `lc-optimistic:reverted`, and the region
  says the change wasn't saved. A textarea and a password field keep what was typed. After a 5xx
  or no answer, Retry puts the change back on the fields still as they went back and sends it
  again, under the same `Idempotency-Key`.
- **A dialog in a Turbo frame.** `lc_dialog` or `lc_sheet` with `open: true` opens as it arrives.
  Closed, it plays its exit and leaves a frame it is all the contents of (wrappers allowed), which
  forgets its `src`, so the same link loads it again; `keep_in_frame: true` leaves it where it is,
  as does a frame with other content, for a trigger to open it again. A morph keeps it open, Back
  brings the page back with it closed, and each step a frame's answer puts in its place hands focus
  back to what opened the first.
- **The modal frame.** `lc_modal_frame` in the layout is the frame (`id: "modal"`) for dialogs that
  load over whatever page is showing. A link into it (`data-turbo-frame="modal"`) starts loading as
  it is pressed, and Turbo's hover prefetch, which kept a failed answer for ten seconds, is off for
  it. A stream that empties or removes an open dialog that arrived (`turbo_stream.update "modal"`
  after a save) lets it play its exit first, and the refresh that follows keeps the frame until it
  has left. On a visit of the dialog's own address, render the page behind it with the frame filled
  in and `page_url:` that page: the address bar and Turbo take it, so a reload or a save's refresh
  shows that page and morphs. A frame a link filled keeps the address as it is.

```erb
<%= lc_form_with model: @settings, auto_submit: true do |form| %>
  <%= form.field :name %>
<% end %>

<%= lc_form_with url: archive_note_path(note), method: :patch,
      optimistic: { "#note-#{note.id}" => { "data-archived" => "" } } do %>
  <%= lc_button "Archive", type: :submit %>
<% end %>

<%# The layout, once: %>
<%= lc_modal_frame { yield :modal } %>

<%# A link with data-turbo-frame="modal" loads this page, and its frame fills the layout's. On a
    visit of its own, the page behind renders with the frame filled in. %>
<% content_for :modal, flush: true do %>
  <%= lc_dialog id: "settings", title: "Settings", trigger: false, open: true, page_url: group_path(@group) do %>…<% end %>
<% end %>
<%= turbo_frame_request? ? lc_modal_frame { yield :modal } : render(template: "groups/show") %>
```

### Search

```erb
<%= lc_search label: "Search projects", src: search_path %>
```

A trigger, named by its text (`trigger_label:`), opens a full-screen search; `shortcut: "mod+k"`
opens it from anywhere. With `src:` the server answers each query with `lc_search_group` and
`lc_search_result` rows. With a block, the rows in it are filtered in the browser. Or handle
`lc-search:query` yourself. A search that fails says so. `history: true` (or a localStorage key of
your own) remembers the query of each result a person opens, on their device, and lists the last
`history_limit:` (5) while the field is empty, ahead of the results: the arrows reach them, Enter
searches one again, and Clear forgets them. `history_items: :results` keeps the results opened
instead (link, title and detail, links on your own site only), and Enter opens one again. When an
answer replaces the row in focus, focus goes to the first new row, or back to the field.

`anchored: true` opens it as a dropdown instead of over the whole page: the field lands on the
trigger, or on the nearest element around it marked `data-lc-search-anchor` (a header's search
box), the results hang under it and the page stays clear. Below `sm` it spans the screen at that
box's top.

`lazy: true` starts search's controller on first use: the page fetches its code at the first
press or focus on the trigger, or at the shortcut, which works from the first load, and the press
or key opens search once the code has arrived. The trigger names the shortcut
(`aria-keyshortcuts` and the hint, in the reader's platform notation) from the start. Use it
wherever nothing reaches the controller before someone opens search, as in most layouts. It is
opt-in because it renders `data-lc-lazy-controller` in place of `data-controller`, which an
outlet, a `[data-controller~=lc-search]` selector or `getControllerForElementAndIdentifier` would
miss. The controller dispatches `lc-search:connect` as it connects.

### Share, resend and reveal

```erb
<%= lc_copy_button share: { title: @trip.name, url: trip_url(@trip) } %>
<%= lc_button_to "Resend code", resend_code_path, available_at: @code.sent_at + 30.seconds %>
<%= lc_reveal do %>…<% end %>
```

- `lc_copy_button share:` opens the device's share sheet where the browser has one and copies the
  URL where it doesn't. Sharing dispatches `lc-copy:shared`; closing the sheet is no error. Just
  before the sheet opens the button dispatches `lc-copy:before-share` with `{ data }`: add
  `data.files`, such as a picture of a result your page has already drawn, and they go where the
  browser can share files (elsewhere the text and link go alone); cancel it to share yourself.
  `block: true` makes the button fill its row, `icon:` names the Heroicon it rests on, and
  `icon_only: :narrow` shows only the icon below the `sm` breakpoint, its label still its name.
  A labelled button holds the width of its longest label (idle, `copied_label:`, `error_label:`),
  so keep those short; `copied_status:` is what a screen reader hears once it has copied, such as
  "Link copied to the clipboard", and leaves the button's width alone (`copied_label:` by default).
  `keep_label: true` keeps the label as it is in every state, so the button is as wide as its label
  alone: the icon says copied or failed, and the status says it in words (`copied_label:`, or
  `copied_status:`, and the failure).
  Where the browser refuses the clipboard, the text is left to copy by hand, as `window.prompt`
  once offered it: a read-only field beside Retry shows it, focused and selected, until the next
  press; a `source:` field is selected in place.
- `available_at:` on `lc_button` and `lc_button_to` holds the button back until that moment, which
  the server gives so a reload keeps the wait. It is `aria-disabled` and reads "Resend code in
  30 s" (`waiting_label:`, with `%{seconds}`, or `%{time}` for m:ss); a wait of a minute or more
  reads "Resend code in 1:30" by default. When the time runs out it enables itself and a screen
  reader hears so. Without JavaScript it stays pressable, so keep the server's rate limit.
- `lc_reveal` rises in as it scrolls into view, and under reduced motion is simply there. Behind it
  is the in-view marker: `import "lostcoords/ui"` sets `data-lc-in-view` on any element with
  `data-lc-in-view-watch` while it is on screen (`data-lc-in-view-threshold`, `-margin`, `-once`),
  whether the server rendered it, a script added it or a script set the attribute later,
  from one shared IntersectionObserver, and dispatches `lc-in-view:enter` and `:leave`. Style it with
  `motion-safe:in-data-lc-in-view:…`, or play a clip on enter after checking reduced motion.

### Toggles, counts, lists and empty states

```erb
<%= lc_toggle_to "Wants to go", saved ? place_save_path(place) : place_saves_path(place), pressed: saved, method: saved ? :delete : :post %>
<%= lc_icon_button "Filters", icon: "adjustments-horizontal", count: @filters.size, count_label: "%{count} on" %>
<%= lc_toggle_group label: "Furigana", name: "furigana", value: "show", layout: :grid, columns: 2 do %>…<% end %>
<%= lc_list_group variant: :plain do %>…<% end %>
<%= lc_empty_state title: "Nothing fits", media: image_tag("mascot.svg", alt: "") %>
```

- `lc_toggle_to` is a chip whose press submits a `button_to` form, for a state the server keeps.
  `pressed:` is that state; the chip flips as the form submits (`data-lc-optimistic`) and flips
  back, with the request toast, if it fails. The server's answer renders it again with its new
  state, URL and method.
- `count:` on `lc_icon_button` (and `_link_to`, `_to`) draws the number on the button's corner, 99+
  past 99 and nothing at 0; it describes the button, as the number or as `count_label:`.
- `lc_toggle_group layout: :grid, columns: 2` fills the width in rows of that many items, each label
  wrapping; a `grid-cols-*` utility such as `sm:grid-cols-4` changes the count at a breakpoint.
- `lc_list_group variant: :plain` lays rows on the surface around them, a hairline apart, for a
  list in a popover, dialog or card. A titled `lc_list_row` with `href:` takes `link_attributes:`
  for its title's link, such as `data: { turbo_frame: "_top" }`.
- `lc_empty_state media:` puts your own markup, such as an illustration, where `icon:` would be.

### Tables

`lc_table` yields a builder for headers that sort and rows that can be selected:

```erb
<%= lc_table label: "Expenses" do |table| %>
  <% table.actions bulk_expenses_path, method: :patch do %>
    <%= lc_button "Mark as settled", type: :submit, name: "status", value: "settled" %>
    <%= lc_button "Delete", type: :submit, tone: :destructive, name: "_method", value: "delete" %>
  <% end %>
  <thead>
    <tr><%= table.select_all %><%= table.sort "Date", :date, default: :desc %><%= table.sort "Amount", :amount %></tr>
  </thead>
  <tbody>
    <% @expenses.each do |expense| %>
      <tr><%= table.select expense.id, label: expense.title %><td><%= l expense.date %></td><td><%= expense.amount %></td></tr>
    <% end %>
  </tbody>
<% end %>
```

- **Sorting is the server's.** `table.sort` renders a header that links to the page with the
  request's own query plus `sort=amount&direction=asc`, or `desc` while that column is the sort. The
  sorted column has `aria-sort` and an arrow. `default:` marks the column the page is sorted by when
  the request names none, and `first: :desc` has a column ask for descending first, for dates and
  amounts. `direction: :desc` sorts a column one way only: every press asks for that order. The
  link drops `page`, so a new order starts on its first page.
  `sort_param:`, `direction_param:` and `page_param:` rename the parameters.
- **Selection is the browser's.** `table.select_all` and `table.select` put a checkbox in the header
  and in each row. A selected row has `data-lc-selected`. The header checkbox selects every row that
  isn't hidden and shows a mixed state while only some are selected. Shift-click or Shift+Space
  selects the rows between the last one clicked and this one. Escape clears.
- **The bar.** While rows are selected, a bar sticks to the bottom of the screen with the count,
  which is read out politely, the buttons from `table.actions` and a clear button. Every row's
  checkbox belongs to that form (`form=`) under `select_name:` (`ids[]`), so a submit button sends
  the selected ids with its own name and value. Call `table.actions` before the rows. Without it,
  the checkboxes belong to the form around the table.
- **Every matching row.** `table.select_all matching: @pagy.count` says how many rows match across
  every page. Once every row shown is selected and more match, the bar offers "Select all 248", a
  toggle (`aria-pressed`) that enables a hidden field, `all_matching=true` (`matching_name:`), in the
  actions form, and makes the count read "All 248 selected". Clearing a row turns it off. The
  server reads `params[:all_matching]` and acts on the whole query, not only `ids[]`.
- One `lc-table` controller serves the whole table. It keeps the selection by value through a Turbo
  morph or a stream that adds or replaces rows, and drops a row that leaves. A choice dispatches
  `lc-table:change` with `{ values, matching }`.
- `scroll_attributes:` takes HTML attributes for the region that scrolls, such as a border or a
  `max-height` class.
- **Groups.** A row of one `<th scope="rowgroup" colspan="3">Today</th>` titles the rows under it,
  in the column headers' ink. A rule parts it from the rows above, and none sits between it and
  the first row it heads. `colspan` marks it as a title, even `colspan="1"`, where a `rowspan`
  header beside its rows is left alone. Give each group its own `<tbody>`, or run them on in one.

### Hotkeys

```erb
<%= lc_button_link_to "Dashboard", dashboard_path, data: { lc_hotkey: "g d", lc_hotkey_group: "Go to" } %>
<%= lc_button_to "Good", grade_path(card, grade: 3), data: { lc_hotkey: "3" } %>
<%= lc_button "Send", type: :submit, data: { lc_hotkey: "Mod+Enter", lc_hotkey_fields: true } %>
```

`data-lc-hotkey` takes [@github/hotkey](https://github.com/github/hotkey)'s syntax: a key (`"3"`), a
sequence (`"g d"`), a combination (`"Mod+k"`, ⌘ on Apple platforms and Ctrl elsewhere) and
alternatives after commas. One listener on the document clicks the element, or focuses it if it is a
field, after `lc-hotkey:fire`, which can cancel it. It skips an element that is hidden, disabled,
inert or behind a modal dialog, and keys typed in a field or an editable element, unless the hotkey
has `data-lc-hotkey-fields`. Each element gets `aria-keyshortcuts` in the reader's platform's keys;
ARIA can't say a sequence, so a sequence gets none. `?` opens `lc_hotkeys_dialog`, which lists the
shortcuts a person can use now, grouped by the `data-lc-hotkey-group` on each or around it; a button
with `data-lc-hotkeys-open` opens it too.

### Undo and announcements

```erb
<%# app/views/expenses/destroy.turbo_stream.erb %>
<%= turbo_stream.append "toasts" do %>
  <%= lc_toast "Expense deleted.", undo: expense_restoration_path(@expense) %>
<% end %>

<%# app/views/expenses/create.turbo_stream.erb %>
<%= turbo_stream.prepend "expenses", @expense %>
<%= turbo_stream.lc_announce "Expense added." %>
```

`undo:` renders an Undo button that posts to the path through Turbo (`undo_method:` picks another
verb, and `undo_params:` what it sends, as `button_to`'s `params:`: `undo_params: { ids: [3, 4] }`
sends `ids[]` twice, for a bulk action); the toast closes as it submits. It stays 10 seconds, paused while the pointer or focus is on
it, and only its own buttons close it. Screen readers hear "Expense deleted. Undo is available."
`turbo_stream.lc_announce(message, politeness: :polite)` has screen readers read a message out
without showing anything; `:assertive` interrupts. It writes to the kit's live region, the toast
region's or one it adds, and the same message twice is read twice.

### Reading content

`lc_prose` styles what rendered Markdown produces: headings, lists, quotes, code, tables and
figures. `anchors: true` links each heading that has an id to itself, and `lc_toc(headings:)` builds
the "On this page" list from the same HTML. A `.not-prose` element inside opts out.
`lc_toc` marks the link to the section the reader has scrolled to with `aria-current="location"`,
and a link pressed moves focus to its section, as a skip link does. Sections that scroll in an
element rather than the page take `root:`, a selector for it (`root: "#sheet-body, #panel"` follows
whichever scrolls at the reader's width). A sticky toc is `data-lc-stuck` while it is stuck, for a
shadow. Links added later, by a Turbo stream into the list (`list_attributes: { id: … }`) or a
script, are followed as they arrive. Tune it with
`--lc-reading-size`, `--lc-reading-leading`, `--lc-reading-measure` and `--lc-reading-flow`.

A documentation site lays its pages out with `lc_docs_shell` and links them in order with
`lc_pager`:

```erb
<%= lc_docs_shell navigation: render("navigation"), contents: lc_toc(headings: body) do %>
  <%= lc_prose(anchors: true) { body } %>
  <%= lc_pager previous: [ "Install", install_path ], next: [ "Theming", theming_path ] %>
<% end %>
```

### Loading in place

```erb
<%= lc_lazy_frame "activity", src: activity_path %>
```

The frame loads `src:` once it reaches the screen. Until then it shows three skeleton lines
(`skeleton: 1`, or a block of your own) and is `aria-busy`. The page at `src:` answers with a
`turbo_frame_tag` of the same id. A request that fails shows a message and a Try again button, not
Turbo's "Content missing". Without JavaScript the frame shows a link to `src:` instead of the
skeleton ("Open this section", or `link_label:`). The kit gives the frame `display: block`: a frame
at `display: contents` has no box, so it never reaches the screen and never loads.
`error_attributes:` takes HTML attributes for the failure's row, its message and Try again, such
as `class: "p-4"` for a frame that sits flush in a tile, with a padded placeholder of your own.

A skeleton line (`lc_skeleton`) takes a card's tile fill (`--lc-tile-bg`) and elsewhere
`--lc-field-fill`, a wash of the ink, so it shows on the page, in a dialog and on a sheet, even
where `--muted` is that surface's colour. A request that fails with no answer at all ("Failed to
fetch") shows the frame's message and leaves no unhandled rejection behind it.

```erb
<%= lc_infinite_scroll "places", next: @pagy, items_attributes: { class: "grid gap-content" } do %>
  <%= render @places %>
<% end %>
```

The same view answers every page. The block renders this page's items, each a child of the list
(`as: :ul`). `next:` is the next page's URL, `nil` on the last page, or a Pagy object: its
`page_url(:next)`, or this URL with `page=` set to its `next`. As the reader reaches the end, the
next page's items are appended to the list, the link moves on to the page after, and a status region
says "8 more items loaded". The root dispatches `lc-infinite-scroll:load` with `{ count, items }`.
Without JavaScript, "Load more" is a link to the next page; with it, pressing the link loads the
page in place, and after a failure it tries again. Pressing it moves focus to the first new item. A
page that loads while the link has focus, because Tab brought it onto the screen, leaves focus on the
link, which now loads the page after (on the last page, on the first new item), so the next Tab goes
on past the list.

The address stays on the first page. Back to the list from a page the reader opened brings back
every page loaded and the scroll position, from Turbo's cache; a reload, or a page Turbo no longer
keeps, starts again at the first page. A Turbo refresh (a broadcast after a record is added, say)
takes the new first page and keeps the pages loaded after it, so an item added at the top shows
without losing the reader's place. Give each item an id, such as `dom_id(place)`: an item the new
first page already holds is not shown twice.

```ruby
def index
  @pagy, @places = pagy(Place.order(:name))
  render partial: "places/list" if lc_infinite_scroll_page?("places")
end
```

The next page arrives in a frame the kit names for the list, so a controller asks
`lc_infinite_scroll_page?("places")` (in every controller and view) rather than matching that name.
The page number is in `params[:page]`, or the parameter `page_param:` names. The answer can be the
whole page or only the list, the same `lc_infinite_scroll` call with this page's items, plus any
`<turbo-stream>` actions, which run once the items are in (a count above the list, say). An empty
answer (`head :no_content`) ends the list. `start: :manual` waits for a press on "Load more" before
the first page after this one; every page after that loads as the reader reaches it.

```erb
<%= turbo_frame_tag "build", src: build_path, refresh: :morph, data: { lc_poll: "15s" } %>
```

A turbo-frame with `data-lc-poll` (`"15s"`, `"500ms"`, `"2m"`; `lc_lazy_frame` takes `poll:`)
reloads that often, all from one timer. It waits while the tab is hidden, the browser is offline, a
modal dialog is open over it, or it holds an open dialog, an open popover or the field the person
is typing in, and reloads once when that ends. With `refresh: :morph`, what it holds keeps its focus
and state.

```erb
<%= turbo_frame_tag "import", src: import_path(@import), refresh: :morph do %>
  <%= tag.p @import.status, data: { lc_poll: ("5s" unless @import.finished?) } %>
<% end %>
```

`data-lc-poll` can also sit on an element inside the frame, where the answer renders it: the frame
polls while its content holds one and stops once an answer leaves it out, as when an import has
finished. A reload that fails raises no request-failure toast; each failure in a row doubles the wait,
up to 16 times the interval, and an answer resets it. An answer that redirected to a page without
the frame (a sign-in, a record that is gone) becomes a visit to that page.

### View transitions

```erb
<%# in <head> %>
<%= lc_view_transition_meta_tag %>

<%= link_to project_path(project) do %>
  <h3 data-lc-transition-name="project-<%= project.id %>"><%= project.name %></h3>
<% end %>
```

An element with `data-lc-transition-name` moves into the element of the same name on the next
page. The kit names it only while Turbo captures a page, only while it is on screen (on the new
page, where Turbo is about to scroll it) and wholly inside any scroller that holds it, so a card
cut off by a scrolling panel never flies over what is beside it, and only the first of each name;
it takes the names away once the visit ends. Nothing patches the DOM.

With `data-lc-transition-pressed-only`, an element is named on the page left only when the reader
pressed it (the link is it, holds it or sits inside it), and it takes its name before any other:
of fifty results named alike, the one opened grows into the page and the rest leave with theirs.

A visit from a page with nothing named on screen swaps the page plainly: a transition snapshots
both pages and holds `turbo:load` until it ends, which costs a phone or a GPU-less browser for a
fade that carries nothing. `lc_view_transition_meta_tag(crossfade: true)` crossfades every visit
instead. Under reduced motion, the device's or the app's `data-motion`, no transition runs.

## The contract

`Lostcoords::Ui::Contract.to_h` lists what an app may hook into: the classes and utilities, part
slots, `--lc-*` variables, `data-lc-*` attributes, controllers and events, and the JavaScript
modules and exports an app may import (see [JavaScript API](#javascript-api)), under `requests`
the methods every controller and view has for the kit's own requests (`lc_infinite_scroll_page?`,
`lc_validating?`, `lc_touched_fields`), and under `browsers` the browsers the kit supports
(`Lostcoords::Ui::BROWSERS`). Each component
declares its own, a test holds the declarations to the names the source uses, and the list is
published at [ui.lostcoords.com/contract.json](https://ui.lostcoords.com/contract.json). Every
`--lc-*` variable in it has a row in the theming guide; the kit's own working values are named
`--_lc-*` and stay out of it. An app checks itself against the version it has installed:

```ruby
# test/lib/ui_contract_test.rb
require "test_helper"
require "lostcoords/ui/test/contract_assertions"

class UiContractTest < ActiveSupport::TestCase
  include Lostcoords::Ui::Test::ContractAssertions

  test "the app uses only what lostcoords-ui publishes" do
    assert_lc_contract(root: Rails.root, allow: %w[lc-own-thing])
  end
end
```

A name a release publishes stays until a breaking release (the next minor while the version is
0.x, as `~> 0.21.1` reads it; the next major from 1.0) removes it. Each release keeps its contract
in `test/contracts/<version>.json`, and `bin/contract-check` fails, with the list, when a name one
of them published is gone without that bump. Before a release removes an option, the option warns.
A component declares

```ruby
deprecated :size, "use size: :sm", "0.23.0", value: :xs   # works, and warns
```

and, with that line in `lc_button`'s component, `size: :xs` warns "lc_button size: :xs is
deprecated and will be removed in lostcoords-ui 0.23.0; use size: :sm" through
`Rails.application.deprecators[:lostcoords_ui]`, so an app's `config.active_support.deprecation`
setting (`:raise` in tests, say) applies to it. The contract lists each one under `deprecations`
(none yet). In the release it names, the line becomes `removed :size, "use size: :sm", "0.23.0",
value: :xs`, and the option raises with that message.

## JavaScript API

`import "lostcoords/ui"` is all most apps need. An app's own controllers may also import the
modules below, by these names. They are in the contract (`javascript` in `/contract.json`), so a
release keeps each until a breaking release removes it. Every other module under
`lostcoords/ui/helpers`, and every other export of these, is the kit's own and may change in any
release.

```js
import { keepThroughMorph } from "lostcoords/ui/helpers/morph"
import { openDialog, closeDialog } from "lostcoords/ui/helpers/dialog"
```

| Module | Exports |
| --- | --- |
| `lostcoords/ui` | `started()`: resolves once every behaviour the page has asked for has started, which a system test waits for |
| `lostcoords/ui/helpers/announce` | `announce(text, politeness = "polite")`: says text to screen readers |
| `lostcoords/ui/helpers/catalog_picker` | `CatalogPicker`: a Stimulus controller to extend for a picker over a catalog too long to render with the page |
| `lostcoords/ui/helpers/collapsible` | `delegateCollapsibles()`: starts collapsibles, for an app that doesn't `import "lostcoords/ui"` |
| `lostcoords/ui/helpers/confirm` | `confirm(message, element, submitter)` for `Turbo.config.forms.confirm`, and `ask(message, { description, accept, destructive, anchor })`, which resolves to whether the person accepted |
| `lostcoords/ui/helpers/copy` | `delegateCopy()`: starts copy buttons, for an app that doesn't `import "lostcoords/ui"` |
| `lostcoords/ui/helpers/dialog` | `openDialog(dialog, { anchor })`, `closeDialog(dialog, returnValue)`, `showDialog(dialog)`, `registerDialog(dialog, { close, restoreFocus })` for a dialog something else shows (called again, its close replaces the one the dialog has), and `anchorDialog(dialog, anchor)` |
| `lostcoords/ui/helpers/disabled` | `guardDisabled()`: a click on an `aria-disabled` control does nothing, for an app that doesn't `import "lostcoords/ui"` |
| `lostcoords/ui/helpers/dismiss_stack` | `registerDismissable({ element, close, ... })`: Escape, Back and a press outside close it, topmost first |
| `lostcoords/ui/helpers/drag` | `trackDrag(element, { enabled, claims, grip, start, move, end, tap })`: follows vertical drags by touch, and by mouse from a grip, and returns the stop; `project(visible, velocity)`, `nearest(rests, height)` and `rubberBand(wanted, { min, max, room })` for where a release lands; `pace(element, distance, velocity)` carries a fling into the sheet beat; `sheetDuration(element)`: the sheet beat in milliseconds, 0 under reduced motion |
| `lostcoords/ui/helpers/floating_panel` | `FloatingPanel`: a Stimulus controller to extend for a trigger and a popover panel placed beside it |
| `lostcoords/ui/helpers/focus` | `currentOpener(overlay)`, `returnFocus(opener, overlay)` and `settleFocus()`, for focus around an overlay of an app's own |
| `lostcoords/ui/helpers/in_view` | `delegateInView()`: starts the in-view marker, for an app that doesn't `import "lostcoords/ui"`. Every element with `data-lc-in-view-watch`, rendered, added or marked later, carries `data-lc-in-view` while on screen and dispatches `lc-in-view:enter` and `lc-in-view:leave` (they bubble) as it changes |
| `lostcoords/ui/helpers/modal_frame` | `showAddress(url)`: the address bar and Turbo take url as the page shown, so the next refresh morphs it |
| `lostcoords/ui/helpers/morph` | `keepThroughMorph(element, attributeNames)`: keeps attributes through a Turbo morph; returns the release |
| `lostcoords/ui/helpers/panels` | `panelFor(element)`: the `lc_menu` or `lc_popover` around element, with the `lc-menu` and `lc-popover` controllers' methods (`open()`, `close()`, `toggle()`, `isOpen`), or `null`; `delegatePanels()`: starts menus and popovers, for an app that doesn't `import "lostcoords/ui"` |
| `lostcoords/ui/helpers/place` | `place(panel, anchor, options)`: places a popover beside its anchor; returns the release |
| `lostcoords/ui/helpers/requests` | `delegateRequests()`, `import "lostcoords/ui"`, `reportRequestFailure(element, { kind, status, url, retry })`, `lc-request:failed`, `kind`, `"server"`, `"network"`, `"throttled"`, `retry`, `form` |
| `lostcoords/ui/helpers/root_language` | `guardRootLanguage()`, `<html lang>`, `dir`, `import "lostcoords/ui"` |
| `lostcoords/ui/helpers/theme` | `setTheme(choice)`, `themeChoice()`, `resolveTheme(choice)`, `setTheme` |
| `lostcoords/ui/helpers/snap_sheet` | `isDrawnAsSheet(element)`: whether an `lc_snap_sheet` is a sheet at this width; `restingHeight(element)`: the pixels it covers at its rest |
| `lostcoords/ui/helpers/tooltip` | `delegateTooltips()`: starts tooltips, for an app that doesn't `import "lostcoords/ui"` |
| `lostcoords/ui/helpers/top_layer` | `showPopover(element)` and `hidePopover(element)`, which do nothing when it is already so or off the page |
| `lostcoords/ui/helpers/viewport` | `isSheetViewport()`: below the `sm` breakpoint, where a dialog is a sheet; `prefersReducedMotion()`: the device's request or `<html data-motion="reduced">` or `"none"` |

## Check your stylesheet

The test that keeps the kit's own rules cheap to restyle also checks an app's. It builds
`app/assets/tailwind/application.css` (or reads the stylesheet at `path:`), leaves out the kit's
layers and Tailwind's preflight, and fails with one line for each rule, with its fix:

- the rule's last part names no class, id, attribute or element, so Chromium tries it on every element
  (`:is()` lists, `*`, `space-*`, `divide-*`);
- a `:has()` on `html`, `:root` or `body` searches the page;
- `group-has-*` or `peer-has-*` styles every element inside a `:has()`;
- `group-aria-busy-*` styles every element inside `<html>` while Turbo marks it busy.

```ruby
# test/lib/ui_stylesheet_test.rb
require "test_helper"
require "lostcoords/ui/test/stylesheet_assertions"

class UiStylesheetTest < ActiveSupport::TestCase
  include Lostcoords::Ui::Test::StylesheetAssertions

  test "no rule in the app's stylesheet restyles the whole page" do
    assert_lc_stylesheet(root: Rails.root)
  end
end
```

`bin/rails lostcoords_ui:check_stylesheet` prints the same findings and exits non-zero
(`STYLESHEET=app/assets/builds/tailwind.css` reads a built one). Both read the rules an app keeps,
each with its reason, from `config.lostcoords_ui.stylesheet_allow = { "::selection" => "why" }`;
`assert_lc_stylesheet(allow:)` replaces them. An allowed selector that no rule needs any more (the
rule is gone, or it gives Chromium a key now) is a finding too, so the list can only shrink. The [Performance guide](https://ui.lostcoords.com/performance#check-your-app)
explains each finding.

A plain Ruby script, such as a `bin/house-rules` that boots no Rails app, calls the check itself.
With no app booted, `for_app` builds a copy of the entry with absolute paths and the kit's
stylesheet in place of the generated `builds/tailwind/lostcoords_ui.css`. It writes nothing into the
app, and `allow:` defaults to none:

```ruby
require "bundler/setup"
require "lostcoords/ui/stylesheet_check"

findings = Lostcoords::Ui::StylesheetCheck.for_app(root: Dir.pwd, allow: { "::selection" => "why" }).findings
abort findings.join("\n") if findings.any?
```

## Check your pages' work

The kit's work budgets also ship for an app's own pages. They read Chromium's trace and count
work, not time, so they give the same answer on any machine:

- `assertPageWork(page)` / `assert_lc_page_work` adds a node to the page in five ways and fails when
  one restyles more than 10 elements (`newNode:` / `new_node:`). Then it watches 30 frames and fails
  when the page restyles in more than 5 while nothing animates, or restyles more than what animates.
- `assertWork(page, action, { layouts, restyled })` / `assert_lc_work(layouts:, restyled:) { … }`
  fails when the action's scripts force more layouts than `layouts` (0 by default), or a restyle
  reaches more than `restyled` elements. It returns what it traced.
- `traceWork(page, action)` / `lc_trace_work { … }` returns the restyles and layouts, for checks of
  your own.

A forced layout is the kit's when the script that read the layout runs through `/lostcoords/ui/`,
and the app's when it runs through any other script of the page (`app:` takes a RegExp, or a
function or proc of the script's URL, to say otherwise). Turbo's and Stimulus's own count for
neither. A failure names the read, and what made the work due:

```
Over the work budget on http://127.0.0.1:3000/groups/1:
- forced 1 layout, over the budget of 0:
  - the app's measure (controllers/filter_controller.js:31) read the layout after <main id='main'>: Inline CSS style declaration was mutated, by the app's measure (controllers/filter_controller.js:30)
```

With Playwright Test, import `lib/lostcoords/ui/test/work_budget.mjs` from the installed gem. It
imports nothing itself:

```js
import { execFileSync } from "node:child_process"

const gem = execFileSync("bundle", ["info", "--path", "lostcoords-ui"]).toString().trim()
const { assertPageWork, assertWork } = await import(`${gem}/lib/lostcoords/ui/test/work_budget.mjs`)

test("filtering forces no layout", async ({ page }) => {
  await page.goto("/groups/1")
  await assertPageWork(page)
  await assertWork(page, () => page.getByRole("button", { name: "Filter" }).click(), { layouts: 0 })
})
```

With Capybara and `capybara-playwright-driver`, include the Ruby assertions, which run the same
checks (`playwright:` takes a playwright-ruby-client page outside Capybara). In WebKit or Firefox
they skip the test, so keep budgets in tests of their own. Selenium can't read Chromium's trace: an
app whose system tests use Selenium runs the budgets from a Playwright suite.

```ruby
require "lostcoords/ui/test/work_assertions"

class WorkBudgetTest < ApplicationSystemTestCase
  include Lostcoords::Ui::Test::WorkAssertions

  test "filtering forces no layout" do
    visit group_path(groups(:trip))
    assert_lc_page_work
    assert_lc_work(layouts: 0, restyled: 50) do
      click_on "Filter"
      assert_text "3 expenses"
    end
  end
end
```

## Load a page's modules at once

A browser learns of a module's imports only once the module has arrived, and the kit's helpers
and controllers sit two or three imports deep, so a phone fetches a page's modules in several
round trips before a tap works. Ask for all of them at once instead of `javascript_importmap_tags`:

```erb
<head>
  <%= stylesheet_link_tag "tailwind", "data-turbo-track": "reload" %>
  <%= javascript_inline_importmap_tag %>
  <%= lc_module_preload_tags %>
  <%= javascript_import_module_tag "application" %>
</head>
<body>
  <%= yield %>
  <%= lc_controller_preload_tags %>
</body>
```

- `lc_module_preload_tags` preloads `application` and every module it imports, however deep
  (`lc_module_preload_tags "application", "admin"` for more entry points; `dynamic: true` follows
  `import("…")` too). It reads the sources, so the list can't drift from them, and ignores the
  importmap's `preload:` flags.
- `lc_controller_preload_tags` preloads the controllers the page's `data-controller` attributes
  name, which `lazyLoadControllersFrom` imports by a name it builds at runtime, and the kit's
  helpers whose markup the page has (a tooltip, a validated form), which `import "lostcoords/ui"`
  imports once it sees that markup, with their imports. It finds them with the selectors the
  browser uses, read from the same list.
  It reads the page rendered before it, so it goes last in `<body>`, outside other helpers' blocks;
  `under:` names your loader's prefix if it isn't `"controllers"`.
- `lc_module_preload_tags` renders a small script, with the request's CSP nonce, that adds the
  `modulepreload` links. After the stylesheets it runs once they have loaded, so the modules don't
  share the network with the CSS the first paint waits for. As `<link>` tags the browser fetched
  them at once, and on a throttled phone connection a docs page painted 650 ms later; this way it
  paints as early as with no preloads and is ready 450 to 500 ms sooner. The script is
  `data-turbo-eval="false"`: a visit to a page whose head list differs doesn't run it again under
  the first response's policy, and `import "lostcoords/ui"` adds that list instead.
- `lc_controller_preload_tags` renders no script: its list is data, a
  `<template data-lc-preload-modules>`. Turbo runs a new page's `<body>` scripts again on every
  visit, Back and refresh with the new response's nonce, while the document keeps the first
  response's Content Security Policy, so with a nonce per request a script there would be refused
  on every visit. On the first load the head's script adds the list's links once the parser has
  finished, before the module scripts run, and it watches nothing while the page parses; after
  each Turbo visit, Back, refresh or frame `import "lostcoords/ui"` adds the new page's, with the
  nonce of the page's first scripts. Nothing touches the importmap, so a visit never reloads the
  page.
- `after: :first_paint` asks for a heavy module once the page has painted, such as a map's
  library that its controller imports with `import()` once the map is on screen:
  `lc_module_preload_tags "controllers/map_controller", dynamic: true, after: :first_paint`. It
  renders a list, not a script, so it goes anywhere in the page and works after Turbo visits too,
  through `import "lostcoords/ui"`. It leaves out what an earlier preload helper of the page asked
  for.
- `lc_search lazy: true` and `lc_emoji_picker lazy: true` render `data-lc-lazy-controller` where
  they would render `data-controller`, and `import "lostcoords/ui"` adds the controller at the
  first press, focus or change inside one, or at search's shortcut, holding that event until the
  controller dispatches `<identifier>:connect`. `lc_controller_preload_tags` leaves these
  controllers out of the page's list and renders one list for each, `data-lc-preload-after="use"`
  and `data-lc-preload-controller`, which `import "lostcoords/ui"` asks for, all at once, only as
  it starts, so its imports don't arrive one after another.
- `lc_controller_preload_tags except: %w[map]` leaves those controllers out, for one that loads
  after the first paint on purpose. An app with its own controller loader passes
  `resolve: ->(identifier) { url }`, which returns the URL its loader imports for an identifier
  (nil for one it doesn't know); the importmap resolves that module's imports.

A module's imports are read once per process and digest: a megabyte of minified library takes
about half a second the first time a page reaches it. The kit pins each of its modules by name, so
a `pin` of yours for one of them wins.

## Development

```sh
bundle install && npm ci
bin/rails server              # the docs app in test/dummy
bin/test                      # Ruby tests
node --test test/unit/*.test.js
bin/lint                      # rubocop, biome, stylelint and bin/house-rules
npx playwright install        # once
bin/browser-test --project=chromium test/browser/dialog.spec.js
bin/browser-test --project=chromium performance   # work budgets: what a change restyles and lays out
bin/visual-diff v0.17.1 dialog   # example panels against a ref, pixel by pixel
bin/contract-check            # nothing a release published is gone without a breaking version
bin/size-budget --verbose     # the built kit CSS and each module's JS against test/size_budget.yml
bin/host-check --dry-run      # sagyocafe, wariwari and shirabe's lint and tests against this checkout
```

`bin/ci` runs `bin/contract-check` and `bin/size-budget`. Its browser steps run
`RERUN_FAILED=1 bin/browser-test`: when at most ten tests fail, they run once more on the same commit,
and the step passes only if they pass then. A test that passes only the second time is flaky. The run
ends by naming it, and `test/dummy/tmp/flaky/tests.tsv` keeps it with its first run's traces, to fix.
A release also writes its contract
(`bin/contract-check --write`) and runs `bin/host-check`, which runs each app's `bin/lint` and tests
(and with `--browser`, its system tests) against this checkout through a temporary Gemfile outside the app, so the app's files
stay as they were. A size past its budget fails with the line to raise; raise it on purpose, in a
commit that says why.

The icon catalog and its MIT license live in `vendor/heroicons`; regenerate them from the pinned
upstream archive with `ruby bin/update-icons`.
