# lostcoords-ui

One component kit for Rails with Turbo and for TypeScript with htmx. On Rails, each `lc_*` helper
renders a complete component: semantic HTML, the ARIA states a screen reader needs and the Stimulus
wiring. In TypeScript, `@lostcoords/ui-tsf` writes the same components as JSX for
[tsf](https://github.com/lostcoords/tsf), and the HTML is the same. One Tailwind v4 stylesheet
styles both. The Rails engine plugs into Propshaft, importmap and `tailwindcss-rails`, and the
TypeScript host is one browser script built with code splitting. The gem also ships the checks that
hold an app to the kit: its published names, its rules for views and stylesheets, and budgets for a
page's work.

```erb
<%# Rails with Turbo: ERB %>
<%= lc_card do %>
  <%= lc_form_with model: @project do |form| %>
    <%= form.field :name, hint: "Shown to everyone in the group" %>
    <%= form.submit %>
  <% end %>
<% end %>
<%= lc_button_link_to "Projects", projects_path, variant: :secondary %>
```

```tsx
// TypeScript with htmx: tsf
<LcButtonLinkTo url="/projects" variant="secondary">Projects</LcButtonLinkTo>
<LcIconButton label="Undo" icon="arrow-uturn-left" hx-post="/deck/undo" />
```

On Rails it needs Ruby 4.0, Rails 8.1, Tailwind v4 and Stimulus. In TypeScript it needs tsf,
Tailwind v4, htmx 4.0.2 or later and a bundler that splits code. Every component, with live
examples in both spellings and its options, is at [ui.lostcoords.com](https://ui.lostcoords.com).
`CHANGELOG.md` lists each release and how to upgrade to it.

It is built for Safari 17.5, Chrome 122, Firefox 130 and later, which `Lostcoords::Ui::BROWSERS`
holds. Hand it to Rails in `ApplicationController` with
`allow_browser versions: Lostcoords::Ui::BROWSERS`. Rails' `versions: :modern` also lets in Safari
17.2 to 17.4, Chrome 120 and 121, Firefox 121 to 129 and Opera 106 and 107, which the kit doesn't
support. Chrome, Firefox and Edge on iOS run the system WebKit, so the kit judges them by their iOS
version against Safari's floor. The [Browser support guide](https://ui.lostcoords.com/browser-support) lists each newer
feature the kit uses and what a person sees without it.

## Install

Pick the path for your host. Both use the same stylesheet and write the same HTML.

### Rails with Turbo

```ruby
# Gemfile
gem "lostcoords-ui", "~> 0.25.0"
```

```css
/* app/assets/tailwind/application.css, after @import "tailwindcss" */
@import "../builds/tailwind/lostcoords_ui.css";
```

```javascript
// app/javascript/application.js
import "lostcoords/ui"

// app/javascript/controllers/index.js
import { lazyLoadControllersFrom } from "@hotwired/stimulus-loading"
import { application } from "controllers/application"

lazyLoadControllersFrom("controllers", application)
```

Render these once in the layout, before `</body>`:

```erb
<%= lc_toast_region %>
<%= lc_confirm_dialog %>
```

The [Installation guide](https://ui.lostcoords.com/installation#rails) covers importing only the
components you render, and translations. [Fast pages](https://ui.lostcoords.com/fast-pages) covers
loading a page's modules in one round trip.

### TypeScript with htmx

```sh
bun add @lostcoords/ui @lostcoords/ui-tsf htmx.org
```

```css
/* app.css */
@import "tailwindcss";
@import "@lostcoords/ui/css";
```

```ts
// app/client.ts, built with code splitting: bun build app/client.ts --splitting --outdir public/assets
import "htmx.org"
import "@lostcoords/ui/hosts/htmx"
```

Render the toast region once in the layout, then use the components:

```tsx
import { LcButton, LcToastRegion } from "@lostcoords/ui-tsf"

<LcToastRegion id="lc-toasts" requests />
<LcButton icon="plus" hx-post="/projects">Create project</LcButton>
```

`bunx lc-check` holds your `.tsx` files to the same rules as ERB. The
[Installation guide](https://ui.lostcoords.com/installation#typescript) has each step, and the
[htmx guide](https://ui.lostcoords.com/htmx) covers toasts, pending buttons, failures and confirms.

## The rules

These rules are for the people and agents who write an app's views. `assert_lc_views` checks rules
1 to 7, rule 9 (rule 7 only warns) and the ids rule 11 asks for, `assert_lc_page` checks rule 10 and
`assert_lc_motion` the rest of rule 11.

1. **Helper first.** Write an `lc-*` class by hand only on an element no helper renders, such as a
   `form.submit` under a plain `form_with`. Prefer `lc_form_with`, whose `f.submit` takes
   `variant:`. ([Components](https://ui.lostcoords.com/components))
2. **Options give the look, `class:` places it.** A look is `variant:`, a colour role `tone:`, a
   scale `size:` and a state its ARIA name. `class:` sets width, margin and flex or grid
   placement. `--lc-*` variables restyle. When no option fits, ask the kit for one. Don't override
   the kit's styles. ([Option vocabulary](#option-vocabulary))
3. **Use only published names.** Use the names in the installed version's contract
   (`/contract.json`). `--_lc-*` variables are private.
   ([Testing](https://ui.lostcoords.com/testing))
4. **The kit wires its own behaviour.** Don't write `data-controller="lc-…"`. A dialog opens with
   `data-lc-dialog-open="<id>"` or `openDialog`, and closes with `data-lc-dialog-close`. Code
   reaches a menu or popover with `panelFor(element)`. ([Turbo](https://ui.lostcoords.com/turbo))
5. **Restyle through variables.** Don't set properties on `.lc-*` or `data-slot` selectors, and
   don't use arbitrary variants that reach into a kit component's parts. You can set a `--lc-*`
   variable on `.lc-x`. ([Theming](https://ui.lostcoords.com/theming))
6. **Hide with the `hidden` attribute.** Kit controls are `inline-flex`, which overrides the
   `hidden` class. Hiding at a breakpoint (`hidden sm:inline-flex`) is fine.
   ([Testing](https://ui.lostcoords.com/testing))
7. **Use the kit's behaviour.** The kit already has share, clipboard, theme, toasts, dialogs,
   autosubmit, in-view and polling. ([Turbo](https://ui.lostcoords.com/turbo))
8. **Update at once, or wait.** Update at once for a small change that the server almost never
   refuses and that the person can see undone: a star, archive, a switch. Wait for anything the
   server checks, a payment, a change other people see, or a create whose record the next screen
   needs. ([Requests](https://ui.lostcoords.com/requests))
9. **Follow the general web rules**, from WCAG, the HTML spec and Vercel's Web Interface
   Guidelines: images with `alt` and dimensions, labelled inputs with a `type` (and `autocomplete`
   on personal fields), named icon buttons, zoom and paste allowed, no `tabindex` above 0, no
   `transition-all`, no `unload` listener and no `Cache-Control: no-store` on HTML.
   ([Testing](https://ui.lostcoords.com/testing))
10. **Keep pages fast.** A tap answers within 100 ms, the next page is on its way, the first load
    is light and the page stays still. ([Fast pages](https://ui.lostcoords.com/fast-pages))
11. **Keep motion to the guide.** A hover or press fill is instant in and fades out. Durations and
    curves are the `--lc-duration-*` and `--lc-ease-*` tokens, none over 400 ms; under reduced
    motion nothing moves. ([Motion](https://ui.lostcoords.com/motion))

Taste stays in each app: its palette, radius, spacing rhythm and which sizes it allows.

## Option vocabulary

Every helper uses the same option names.

- `variant:` is a look, such as `:secondary`, `:card` or `:plain`.
- `tone:` is a colour role. Every component's default tone is `:default`, so an error alert needs
  `tone: :destructive`.
- `size:` is a scale. `padding:` on a card, list row or table takes `:sm`, `:md`,
  `:lg` or `:none`.
- `shape:` sets the corners: `:square` (the kit's radius) or `:round` (a circle or a pill).
- A state takes its ARIA name: `pressed:`, `checked:`, `busy:`, `current:` (`true`, `false` or
  `:page`; nav links also take `:auto`) and `selected:` (a boolean).
- `value:` is the chosen value (`lc_select`, `lc_tabs`, `lc_stepper`), and `step:` is the index of
  a step.
- `orientation:` is `:horizontal` or `:vertical`. `edge:` puts a drawer against the screen's start
  or end. `side:` is where a panel opens beside its trigger. A breakpoint is `until:` (where
  something stops) or `_from:` (where it starts), as in `dock_until: :sm` and `header_from: :sm`.
- `class:` places the outer element. Each component's page names that element and says where the
  other attributes land: a form control's `id:`, `aria:` and `name:` reach the control itself.
- `<part>_attributes:` reaches a part: `input_attributes:` reaches a form control,
  `button_attributes:` the button under a tooltip, `panel_attributes:` a menu's panel and
  `table_attributes:` the table.
- `--lc-*` variables restyle a component, such as `--lc-card-padding`, `--lc-badge-bg`,
  `--lc-switch-track` or `--lc-panel-duration`. Each component's page lists its variables.

A keyword that no option takes and that the element doesn't accept as an attribute raises an
error. The error names the option you probably meant, such as
`lc_badge has no variant: option; did you mean tone:?`. A renamed or removed option also raises,
with its replacement.

## Components

Each page shows the component's examples, every option with its values and default, the element
that `class:` lands on, and its keyboard and ARIA table. A compound helper yields a builder for its
parts, such as `dialog.footer` or `table.sort`.

| | Pages and helpers |
| --- | --- |
| Actions | [Button](https://ui.lostcoords.com/components/button): `lc_button`, `lc_button_link_to`, `lc_button_to`, `lc_icon_button`, `lc_icon_button_link_to`, `lc_icon_button_to`, `lc_icon`, `lc_select_trigger`, `lc_split_button`; [Copy button](https://ui.lostcoords.com/components/copy_button): `lc_copy_button`; [Link](https://ui.lostcoords.com/components/link): `lc_link` |
| Forms | [Field](https://ui.lostcoords.com/components/field): `lc_field`, `lc_fieldset`, `lc_error_summary`, `lc_form_with`, `lc_file_drop`; [Input](https://ui.lostcoords.com/components/input): `lc_input`; [Textarea](https://ui.lostcoords.com/components/textarea): `lc_textarea`; [Native select](https://ui.lostcoords.com/components/select): `lc_select`; [Checkbox](https://ui.lostcoords.com/components/checkbox): `lc_checkbox`; [Radio](https://ui.lostcoords.com/components/radio): `lc_radio`, `lc_choice_group`; [Switch](https://ui.lostcoords.com/components/switch): `lc_switch`; [Toggle](https://ui.lostcoords.com/components/toggle): `lc_toggle`, `lc_toggle_to`; [Toggle group](https://ui.lostcoords.com/components/toggle_group): `lc_toggle_group`, `lc_toggle_group_item`; [Combobox](https://ui.lostcoords.com/components/combobox): `lc_combobox`, `lc_combobox_option`, `lc_combobox_results`; [Tag input](https://ui.lostcoords.com/components/tag_input): `lc_tag_input`; [Rating](https://ui.lostcoords.com/components/rating): `lc_rating`; [Avatar upload](https://ui.lostcoords.com/components/avatar_upload): `lc_avatar_upload`; [Emoji picker](https://ui.lostcoords.com/components/emoji): `lc_emoji_picker`, `lc_picker_panel`; [Stepper](https://ui.lostcoords.com/components/stepper): `lc_stepper`, `lc_form_steps`; [Theme switcher](https://ui.lostcoords.com/components/theme): `lc_theme_switcher`, `lc_theme_script`, `lc_theme_color_meta_tag` |
| Display | [Card](https://ui.lostcoords.com/components/card): `lc_card`; [Alert](https://ui.lostcoords.com/components/alert): `lc_alert`; [Badge](https://ui.lostcoords.com/components/badge): `lc_badge`; [Avatar](https://ui.lostcoords.com/components/avatar): `lc_avatar`, `lc_avatar_stack`, `lc_avatar_badge`; [Icon badge](https://ui.lostcoords.com/components/icon_badge): `lc_icon_badge`; [Empty state](https://ui.lostcoords.com/components/empty_state): `lc_empty_state`; [Spinner](https://ui.lostcoords.com/components/spinner): `lc_spinner`; [Skeleton](https://ui.lostcoords.com/components/skeleton): `lc_skeleton`; [Progress and meter](https://ui.lostcoords.com/components/progress): `lc_progress`, `lc_meter`; [Table](https://ui.lostcoords.com/components/table): `lc_table`; [Description list](https://ui.lostcoords.com/components/description_list): `lc_description_list`; [List group](https://ui.lostcoords.com/components/list_group): `lc_list_section`, `lc_list_group`, `lc_list_row`, `lc_list_choice`, `lc_list_item`, `lc_list_field`, `lc_row_link`; [Keyboard key](https://ui.lostcoords.com/components/kbd): `lc_kbd`; [Separator](https://ui.lostcoords.com/components/separator): `lc_separator`; [Carousel](https://ui.lostcoords.com/components/carousel): `lc_carousel`; [Reveal](https://ui.lostcoords.com/components/reveal): `lc_reveal`; [List motion](https://ui.lostcoords.com/components/list_motion): `lc_list_motion`; [Glass](https://ui.lostcoords.com/components/glass): `lc_glass` |
| Loading | [Lazy frame](https://ui.lostcoords.com/components/lazy_frame): `lc_lazy_frame`; [Infinite scroll](https://ui.lostcoords.com/components/infinite_scroll): `lc_infinite_scroll`; [Reorder](https://ui.lostcoords.com/components/reorder): `lc_reorder` |
| Navigation | [App header](https://ui.lostcoords.com/components/app_header): `lc_app_header`; [Dock](https://ui.lostcoords.com/components/dock): `lc_dock`; [Nav list](https://ui.lostcoords.com/components/nav_list): `lc_nav_list`; [Tabs](https://ui.lostcoords.com/components/tabs): `lc_tabs`; [Table of contents](https://ui.lostcoords.com/components/toc): `lc_toc`; [Breadcrumb](https://ui.lostcoords.com/components/breadcrumb): `lc_breadcrumb`; [Skip link](https://ui.lostcoords.com/components/skip_link): `lc_skip_link`; [Search](https://ui.lostcoords.com/components/search): `lc_search`, `lc_search_group`, `lc_search_result`; [Pagination](https://ui.lostcoords.com/components/pagination): `lc_pagination`; [Pager](https://ui.lostcoords.com/components/pager): `lc_pager`; [Docs shell](https://ui.lostcoords.com/components/docs_shell): `lc_docs_shell`; [View transitions](https://ui.lostcoords.com/components/view_transition): `lc_view_transition_meta_tag` |
| Overlays | [Dialog](https://ui.lostcoords.com/components/dialog): `lc_dialog`, `lc_confirm_dialog`, `lc_sheet`, `lc_modal_frame`; [Snap sheet](https://ui.lostcoords.com/components/snap_sheet): `lc_snap_sheet`; [Menu](https://ui.lostcoords.com/components/menu): `lc_menu`, `lc_menu_option`, `lc_menu_radio`, `lc_menu_checkbox`, `lc_menu_group`, `lc_menu_trigger_attributes`; [Popover](https://ui.lostcoords.com/components/popover): `lc_popover`, `lc_popover_trigger_attributes`; [Tooltip](https://ui.lostcoords.com/components/tooltip): `lc_tooltip`; [Toast](https://ui.lostcoords.com/components/toast): `lc_toast`, `lc_toast_region`; [Collapsible](https://ui.lostcoords.com/components/collapsible): `lc_collapsible`; [Hotkeys](https://ui.lostcoords.com/components/hotkeys): `lc_hotkeys_dialog` |
| Layout and text | [Foundations](https://ui.lostcoords.com/components/foundations): `lc_stack`, `lc_inline`, `lc_container`, `lc_split`, `lc_columns`, `lc_section`, `lc_section_header`, `lc_heading`, `lc_text`, `lc_prose` |

## What the kit gives your app

### The practices it encodes

| Practice | Guide |
| --- | --- |
| Forms and validation: `lc_form_with`, `form.field`, the error summary, live validation on the server, unsaved changes and drafts, forms in steps | [Forms](https://ui.lostcoords.com/forms) |
| Requests and failures: the pending state, a failure toast with Retry, saving once with an `Idempotency-Key`, `reportRequestFailure` | [Requests](https://ui.lostcoords.com/requests) |
| Optimistic updates or waiting (rule 8): `lc_form_with optimistic:`, `lc_button busy:`, `lc-pending:` | [Requests](https://ui.lostcoords.com/requests), [Fast pages](https://ui.lostcoords.com/fast-pages) |
| Turbo and Stimulus: refreshes that morph, `lc_modal_frame`, lazy frames, polling, the cache; state in attributes and cleanup in `disconnect` | [Turbo](https://ui.lostcoords.com/turbo) |
| Fast pages: what makes your own pages feel fast, each item with its tool and its check | [Fast pages](https://ui.lostcoords.com/fast-pages) |
| Motion: how long, which curve, answering at once, reduced motion, the duration and easing tokens, each rule with its source | [Motion](https://ui.lostcoords.com/motion) |
| Performance budgets: what the kit costs a page in bytes, restyles and layouts | [Performance](https://ui.lostcoords.com/performance) |
| Accessibility: each interactive component's keyboard and ARIA table, and the web rules `assert_lc_views` checks | [Components](https://ui.lostcoords.com/components), [Testing](https://ui.lostcoords.com/testing) |
| Theming: shadcn colour names, dark mode, the tokens and every `--lc-*` variable | [Theming](https://ui.lostcoords.com/theming) |
| Browser support: the browsers the kit supports and what a person sees without a newer feature | [Browser support](https://ui.lostcoords.com/browser-support) |

### The tools an app runs

The [Testing guide](https://ui.lostcoords.com/testing) explains each check and its findings.

```ruby
# test/lib/lostcoords_ui_test.rb
require "test_helper"
require "lostcoords/ui/test/contract_assertions"
require "lostcoords/ui/test/stylesheet_assertions"
require "lostcoords/ui/test/view_assertions"

class LostcoordsUiTest < ActiveSupport::TestCase
  include Lostcoords::Ui::Test::ContractAssertions
  include Lostcoords::Ui::Test::StylesheetAssertions
  include Lostcoords::Ui::Test::ViewAssertions

  test("the app uses only what the kit publishes") { assert_lc_contract(root: Rails.root) }
  test("no rule restyles the whole page") { assert_lc_stylesheet(root: Rails.root) }
  test("the views keep the kit's rules and the web's") { assert_lc_views(root: Rails.root) }
end
```

- `assert_lc_contract` fails on each `lc-*` class, `--lc-*` variable, `data-lc-*` attribute,
  controller or event the app uses that the installed version doesn't publish, and on the private
  `--_lc-*` variables.
- `assert_lc_stylesheet` fails on each rule in the app's built stylesheet that makes Chromium
  restyle the whole page, with its fix. `assert_lc_components` checks that
  `config.lostcoords_ui.components` includes every stylesheet the app renders.
- `assert_lc_views` reads the app's views, helpers, scripts and stylesheets for the kit's rules
  (rules 1 to 7) and the general web rules (rule 9). Each finding gives `path:line`, the rule and
  the fix. `config.lostcoords_ui.allow` keeps a finding by the key it prints, with a reason, for every check (a warning too), and an entry that no finding needs fails. `assert_lc_checks(root: Rails.root)` runs them all in one test.
- `assert_lc_page` (`lostcoords/ui/test/page_assertions`) and `assertPage` (`page_budget.mjs`)
  hold a page to its budgets: HTML bytes, elements, Stimulus controllers, layout shift and long
  tasks while loading, a Back from the cache and the largest image's priority.
- The work budgets count restyled elements and forced layouts in Chromium's trace, so they give the
  same answer on any machine: `assert_lc_page_work`, `assert_lc_work` and `lc_trace_work` in Ruby
  (`lostcoords/ui/test/work_assertions`), and `assertPageWork`, `assertWork` and `traceWork` in
  `lib/lostcoords/ui/test/work_budget.mjs` for Playwright.
- `bin/rails g lostcoords_ui:agents` writes a marked block into the app's `AGENTS.md`, or replaces
  the one there, and leaves the rest of the file alone. The block, under 8 KB, tells an agent to read
  the installed version's Markdown before using a helper or option it hasn't used. It holds the
  rules above, the option vocabulary, the Turbo and Stimulus rules, the checks to keep in the test
  suite and an index of every helper's Markdown file. Run it again after each upgrade:
  `assert_lc_agents(root: Rails.root)` (`lostcoords/ui/test/agents_assertions`) fails while the
  block is missing or from another version. The kit's `bin/host-check` runs sagyocafe, wariwari and
  shirabe's lint and tests against a kit checkout before each release.
- The gem bundles its docs as Markdown for the installed version: `doc/components/<slug>.md` for
  each component page and `doc/guides/<slug>.md` for each guide, under
  `$(bundle info --path lostcoords-ui)`.
- The site publishes [`contract.json`](https://ui.lostcoords.com/contract.json) (every published
  name, as `Lostcoords::Ui::Contract.to_h` returns it),
  [`api.json`](https://ui.lostcoords.com/api.json) (each helper's options, values, defaults and
  element), [`llms.txt`](https://ui.lostcoords.com/llms.txt) (an index) and
  [`llms-full.txt`](https://ui.lostcoords.com/llms-full.txt) (every component's docs).
- Options are strict. An unknown keyword raises with the option you meant, a removed option raises
  with its replacement, and an option that a later release will remove warns first through
  `Rails.application.deprecators[:lostcoords_ui]`.
- `Lostcoords::Ui::BROWSERS` holds the supported browsers, for `allow_browser`.

## JavaScript API

`import "lostcoords/ui"` is all most apps need. An app's own code may also import these modules
and names. They are in the contract, so they stay until a breaking release removes them. Every
other module and export is the kit's own and may change in any release.

| Module | Exports |
| --- | --- |
| `lostcoords/ui` | `started()`, which resolves once every behaviour the page asked for has started |
| `lostcoords/ui/helpers/announce` | `announce(text, politeness)` |
| `lostcoords/ui/helpers/catalog_picker` | `CatalogPicker`, a controller to extend for a picker over a long catalog |
| `lostcoords/ui/helpers/collapsible` | `delegateCollapsibles()` |
| `lostcoords/ui/helpers/confirm` | `confirm(message, element, submitter)`, `ask(message, options)` |
| `lostcoords/ui/helpers/controller` | `LcController`, the base of a controller that reads plain attributes and `data-slot` parts: `static attrs`, `static on`, `part`, `parts`, `listen`, `keepAttributes`, `setup`, `teardown`, `pageLeaving` |
| `lostcoords/ui/helpers/copy` | `delegateCopy()` |
| `lostcoords/ui/helpers/dialog` | `openDialog`, `closeDialog`, `showDialog`, `registerDialog`, `anchorDialog` |
| `lostcoords/ui/helpers/disabled` | `guardDisabled()` |
| `lostcoords/ui/helpers/dismiss_stack` | `registerDismissable({ element, close })` |
| `lostcoords/ui/helpers/drag` | `trackDrag`, `project`, `nearest`, `rubberBand`, `pace`, `sheetDuration` |
| `lostcoords/ui/helpers/floating_panel` | `FloatingPanel`, a controller to extend for a trigger and its panel |
| `lostcoords/ui/helpers/focus` | `currentOpener`, `returnFocus`, `settleFocus` |
| `lostcoords/ui/helpers/host` | `host.keep(element, attributeNames)`, `host.visit(url)`, and the `lc:leave` and `lc:arrive` events on the document, each with `detail.target` |
| `lostcoords/ui/helpers/in_view` | `delegateInView()` |
| `lostcoords/ui/helpers/modal_frame` | `showAddress(url)` |
| `lostcoords/ui/helpers/panels` | `panelFor(element)`, `delegatePanels()` |
| `lostcoords/ui/helpers/place` | `place(panel, anchor, options)` |
| `lostcoords/ui/helpers/requests` | `delegateRequests()`, `reportRequestFailure(element, { kind, status, url, retry })`, `showRevertedToast()` |
| `lostcoords/ui/helpers/root_language` | `guardRootLanguage()` |
| `lostcoords/ui/helpers/snap_sheet` | `isDrawnAsSheet(element)`, `restingHeight(element)`, `settleSheet(element, rest, { from })` |
| `lostcoords/ui/helpers/theme` | `setTheme(choice)`, `themeChoice()`, `resolveTheme(choice)` |
| `lostcoords/ui/helpers/tooltip` | `delegateTooltips()` |
| `lostcoords/ui/helpers/top_layer` | `showPopover(element)`, `hidePopover(element)` |
| `lostcoords/ui/helpers/viewport` | `isSheetViewport()`, `prefersReducedMotion()` |

### Writing a controller

A controller extends `LcController` and the markup carries `data-controller`, `data-slot` parts and
option attributes, with no `data-action` and no `data-*-target`. `static on` maps an event to a
slot to a method (`click: { "tabs-tab": "select" }`; the slot `""` is the element itself), and
`part("name")` finds a part of the controller's own, never one inside a nested controller of the
same kind. An option's attribute is `data-` plus the controller's identifier plus the option's
name in kebab case, with no `-value`: `static attrs = { errorText: String }` on `lc-combobox` reads
`data-lc-combobox-error-text`, and an app's `currency-picker` that extends it reads
`data-currency-picker-error-text`. The identifier keeps an option from colliding with a published
hook such as `data-lc-dialog-open`. An option's name may not be one of the controller's members.
`pageLeaving()` runs on `lc:leave` for the page, and `keepAttributes(elements, names)` keeps
attributes through a morph; neither names Turbo.

## Development

```sh
bundle install && npm ci
bin/rails server     # the docs app in test/dummy
bin/test             # Ruby, bun and node tests, by path
bin/lint             # RuboCop, Biome, Stylelint, the house rules and tsc
bin/browser-test --project=chromium test/browser/dialog.spec.js
```

`AGENTS.md` describes how to work on the kit: `bin/ci`, the release steps, the house rules, the
size budget and the browser tests. The icon catalog and its MIT license live in
`packages/ui/icons`. To regenerate them from the pinned upstream archive, run
`ruby bin/update-icons`.
