# lostcoords-ui

One component kit for Rails with Turbo, TypeScript with htmx, and Astro. On Rails, each `lc_*` helper
renders a complete component: semantic HTML, the ARIA states a screen reader needs and the Stimulus
wiring. In TypeScript, `@lostcoords/ui/jsx` writes the same components in JSX for
[tsf](https://github.com/lostcoords/tsf) and through a server renderer in Astro. All hosts share one
Tailwind v4 stylesheet. The Rails engine plugs into Propshaft, importmap and `tailwindcss-rails`.
TypeScript and Astro use the same htmx browser script, built with code splitting. The gem ships checks that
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

On Rails it needs Ruby 4.0, Rails 8.1, Tailwind v4 and Stimulus. In TypeScript it needs
Tailwind v4, htmx 4.0.2 or later and a bundler that splits code. The Astro integration supports Astro 6 and 7.
Every component has live examples, options, and Ruby and JSX signatures at [ui.lostcoords.com](https://ui.lostcoords.com).
For an existing app, start with [the migration brief](UPGRADING.md) and follow the [upgrade checklists](CHANGELOG.md) for the releases you cross. Both files ship in the gem and npm package.

It is built for Safari 17.5, Chrome 122, Firefox 130 and later, which `Lostcoords::Ui::BROWSERS`
holds. Hand it to Rails in `ApplicationController` with
`allow_browser versions: Lostcoords::Ui::BROWSERS`. Rails' `versions: :modern` also lets in Safari
17.2 to 17.4, Chrome 120 and 121, Firefox 121 to 129 and Opera 106 and 107, which the kit doesn't
support. Chrome, Firefox and Edge on iOS run the system WebKit, so the kit judges them by their iOS
version against Safari's floor. The [Browser support guide](https://ui.lostcoords.com/browser-support) lists each newer
feature the kit uses and what a person sees without it.

## Install

Pick the path for your host. Each uses the same stylesheet and writes the same HTML.

### Rails with Turbo

```ruby
# Gemfile
gem "lostcoords-ui", "~> 0.33.0"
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
bun add @lostcoords/ui htmx.org @hotwired/stimulus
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
import { LcButton, LcToastRegion } from "@lostcoords/ui/jsx"

<LcToastRegion id="lc-toasts" requests />
<LcButton icon="plus" hx-post="/projects">Create project</LcButton>
```

`bunx lc-check` scans `app/` and fails if it finds no sources. For other trees use
`bunx lc-check --include 'src/**/*.{tsx,ts,js,css}' --include 'page.tsx'` or configure `include` in
`lc-check.config.ts`. The
[Installation guide](https://ui.lostcoords.com/installation#typescript) has each step, and the
[htmx guide](https://ui.lostcoords.com/htmx) covers toasts, pending buttons, failures and confirms.

`<LcImage source="logo.svg" alt="Studio logo" class="w-48 h-auto" />` reserves space for an
asset while it loads. During server setup, pass a synchronous resolver to
`connectHost(() => ({ image: resolveImage }))`. The resolver looks up the logical name in the
app's asset manifest and returns `{ src, width, height }` or `undefined` for an unknown asset.
Use `width` and `height` to override either dimension, and `alt=""` for a decorative image.
For external URLs, use `<img>` with explicit dimensions.


### Astro with htmx

```sh
npm install @lostcoords/ui htmx.org @hotwired/stimulus tailwindcss @tailwindcss/vite
```

If npm installs a separate copy of Vite for the Tailwind plugin on Astro 6, add
`vite@^7` to the app's development dependencies so the two use Astro's Vite major.

```js
// astro.config.mjs
import { defineConfig } from "astro/config"
import tailwindcss from "@tailwindcss/vite"
import lostcoordsUi from "@lostcoords/ui/astro"

export default defineConfig({
  integrations: [lostcoordsUi()],
  vite: { plugins: [tailwindcss()] },
})
```

Use the same `app.css` imports as above and import the stylesheet from your layout.

```astro
---
import { LcButton, LcToastRegion } from "@lostcoords/ui/jsx"
import "../styles/app.css"
---

<LcToastRegion id="lc-toasts" requests />
<LcButton hx-get="/projects" hx-target="#projects">Load <strong>projects</strong></LcButton>
<div id="projects"></div>

<script>
  import "htmx.org"
  import "@lostcoords/ui/hosts/htmx"
</script>
```

The components render on the server and at build time. Load the script once per page through
your layout and leave `client:*` directives off kit components. Return fragment HTML for htmx
with [Astro partials](https://docs.astro.build/en/basics/astro-pages/#page-partials). Use full page
navigation or let htmx handle navigation.

Use the default Astro slot for normal markup. For structured parts such as a dialog footer,
pass the children directly so the kit can place each part.

```astro
---
import { LcDialog } from "@lostcoords/ui/jsx"
---

<LcDialog
  id="remove-project"
  title="Remove this project?"
  label="Remove"
  children={[
    "This action is permanent.",
    LcDialog.Footer({ children: LcDialog.Close({ label: "Keep project" }) }),
  ]}
/>
```

The [component reference](https://ui.lostcoords.com/components) has the same props and parts in
its JSX examples. Run `astro check` on Astro templates and `lc-check` on TSX files.
For request-derived links, pass `currentPath={Astro.url.pathname}` to `LcNavList` or
`host={{ path: Astro.url.pathname, query: queryOf(Astro.url.searchParams) }}` to `LcTable`.
Import `queryOf` from `@lostcoords/ui/jsx`.

### Choose the stylesheet

Start with the full import for dialogs, sheets, navigation, lists and tables. A form-only surface
can replace it with `@import "../builds/tailwind/lostcoords_ui_controls.css";` on Rails or
`@import "@lostcoords/ui/css/controls.css";` in TypeScript. Both keep theme, focus, motion and the request toast region.

For document-wide heading styles and inline code, add
`@import "../builds/tailwind/lostcoords_ui_document.css";` (Rails) or
`@import "@lostcoords/ui/css/document.css";` (TypeScript) after either entry. For just an article
use `lc_prose` or `LcProse`. Keep code in tables and operational displays plain by default.

## Compose in your app

Start with the task and design the whole screen. Choose the information hierarchy, density,
navigation and identity in your app. Use ordinary HTML and CSS, including grid and flex.
The kit's page, stack, card and list helpers are optional starting points.

For example, an order desk might own a shipment row that keeps the route and inspection
action together. Use public colour variables such as `--lc-button-ink` and `--lc-button-bg`
when colours should follow the button through hover and pending states. A Rails partial and a TypeScript component can both use the same control.

```erb
<%# app/views/shipments/_shipment.html.erb %>
<article class="grid grid-cols-[1fr_auto] items-center gap-3">
  <h3 class="min-w-0"><%= shipment.route %></h3>
  <%= lc_button "Inspect", size: :sm, class: "rounded-md px-3",
        "data-lc-dialog-open": dom_id(shipment, :details) %>
</article>
```

```tsx
function ShipmentRow({ route, dialogId }: { route: string; dialogId: string }) {
  return (
    <article class="grid grid-cols-[1fr_auto] items-center gap-3">
      <h3 class="min-w-0">{route}</h3>
      <LcButton size="sm" class="rounded-md px-3" data-lc-dialog-open={dialogId}>Inspect</LcButton>
    </article>
  )
}
```

Render the matching dialog once with that unique ID and `trigger: false` or `trigger={false}`. Let the kit manage
Escape, focus return and phone presentation. Test the result in the actual shell. Keep the row
local until multiple real uses reveal which parts are worth sharing.

## The rules

<!-- rules: generated by bin/spec from packages/ui/rules.json -->
These rules are for the people and agents who write an app's views. Each host's checks hold
what they can:

- Rails with Turbo: `assert_lc_contract` rule 3; `assert_lc_stylesheet` rule 7; `assert_lc_motion` rule 8; `assert_lc_views` rules 1 to 6 and 8; `assert_lc_page` rule 7.
- TypeScript with htmx: `bunx lc-check` rules 1 to 8; `assertPage` rule 7.

1. **Design the screen first.** Choose the layout for the task. Compose HTML, CSS and kit controls freely. Layout helpers are optional. ([Components](https://ui.lostcoords.com/components))
2. **Style public surfaces.** Start with options and ARIA states. Style the documented root with utilities, app classes or `--lc-*` variables. Preserve focus, contrast, touch targets and state feedback. Avoid internal selectors and descendant variants. ([Theming](https://ui.lostcoords.com/theming))
3. **Use only published names.** Follow the installed `/contract.json`. `--_lc-*` variables are private. Select only rendered classes. ([Checks and testing](https://ui.lostcoords.com/testing))
4. **Use the kit’s behaviour.** Don't write `data-controller="lc-…"`. A dialog opens with `data-lc-dialog-open="<id>"` or `openDialog` and closes with `data-lc-dialog-close`; code reaches a menu or popover with `panelFor(element)`. Share, clipboard, theme, toasts, autosubmit, in-view, polling and the viewport helper (breakpoints, reduced motion) are the kit's. Use `lc:arrive` for visits and `lc:leave` for cleanup. ([JavaScript](https://ui.lostcoords.com/javascript))
5. **Hide with the `hidden` attribute.** Controls use `inline-flex`. Reserve the `hidden` class for breakpoints (`hidden sm:inline-flex`). ([Checks and testing](https://ui.lostcoords.com/testing))
6. **Follow the web rules.** Check for images with `alt` and dimensions, `<html lang>`, no `loading="lazy"` on the first image, labelled inputs, a label beyond the placeholder, a `type` on every input, `autocomplete` on personal fields, named icon buttons, zoom allowed, paste allowed, no `tabindex` above 0, leave room for focus rings in scroll containers, no `transition-all`, no `unload` listener and no `Cache-Control: no-store` on HTML. ([Checks and testing](https://ui.lostcoords.com/testing))
7. **Keep pages fast.** Give taps feedback within 100 ms. Keep navigation prompt and pages steady. Check cold-load budgets and key interactions. ([Fast pages](https://ui.lostcoords.com/fast-pages))
8. **Keep motion to the guide.** A hover or press fill is instant in and fades out. Use the kit’s duration and easing tokens. Under reduced motion, settle movement immediately. ([Motion](https://ui.lostcoords.com/motion))
9. **Review the whole screen.** Preserve working patterns and brand. Use beige, cream or display serifs only for a product reason. Lead with names. Skip category eyebrows. Title sheets with the record. Group related facts with spacing and alignment. Add dividers where groups blur together or a row is hard to follow. Use tinted panels sparingly. Keep actions stable. Test full screens early with hard data. Compare before and after on desktop and phones, including 320 CSS px wide by 568 tall. Check visible actions, nested Escape, focus return and recovery. ([Interface design](https://ui.lostcoords.com/interface-design))

Build product components in each app. Share behaviour once real uses agree.
<!-- /rules -->

A coding agent reads the rules from `AGENTS.md`. On Rails, `bin/rails g lostcoords_ui:agents` writes
them there; in TypeScript, `bunx lc-check --agents` does, and `bunx lc-check --agents --check` fails
while the block is stale.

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
- `class:` styles the public root with app classes and utilities. Each component's page names that element and says where the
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
| Forms | [Field](https://ui.lostcoords.com/components/field): `lc_field`, `lc_fieldset`, `lc_error_summary`, `lc_form_with`, `lc_file_drop`; [Input](https://ui.lostcoords.com/components/input): `lc_input`; [Textarea](https://ui.lostcoords.com/components/textarea): `lc_textarea`; [Native select](https://ui.lostcoords.com/components/select): `lc_select`; [Checkbox](https://ui.lostcoords.com/components/checkbox): `lc_checkbox`; [Radio](https://ui.lostcoords.com/components/radio): `lc_radio`, `lc_choice_group`; [Switch](https://ui.lostcoords.com/components/switch): `lc_switch`; [Toggle](https://ui.lostcoords.com/components/toggle): `lc_toggle`, `lc_toggle_to`; [Toggle group](https://ui.lostcoords.com/components/toggle_group): `lc_toggle_group`, `lc_toggle_group_item`; [Combobox](https://ui.lostcoords.com/components/combobox): `lc_combobox`, `lc_combobox_option`, `lc_combobox_results`; [Tag input](https://ui.lostcoords.com/components/tag_input): `lc_tag_input`; [Rating](https://ui.lostcoords.com/components/rating): `lc_rating`; [Avatar upload](https://ui.lostcoords.com/components/avatar_upload): `lc_avatar_upload`; [Swatches](https://ui.lostcoords.com/components/swatches): `lc_swatches`; [Emoji picker](https://ui.lostcoords.com/components/emoji): `lc_emoji_picker`, `lc_picker_panel`; [Stepper](https://ui.lostcoords.com/components/stepper): `lc_stepper`, `lc_form_steps`; [Theme switcher](https://ui.lostcoords.com/components/theme): `lc_theme_switcher`, `lc_theme_script`, `lc_theme_color_meta_tag` |
| Display | [Image](https://ui.lostcoords.com/components/image): `lc_image`; [Card](https://ui.lostcoords.com/components/card): `lc_card`; [Alert](https://ui.lostcoords.com/components/alert): `lc_alert`; [Badge](https://ui.lostcoords.com/components/badge): `lc_badge`; [Avatar](https://ui.lostcoords.com/components/avatar): `lc_avatar`, `lc_avatar_stack`, `lc_avatar_badge`; [Icon badge](https://ui.lostcoords.com/components/icon_badge): `lc_icon_badge`; [Empty state](https://ui.lostcoords.com/components/empty_state): `lc_empty_state`; [Spinner](https://ui.lostcoords.com/components/spinner): `lc_spinner`; [Skeleton](https://ui.lostcoords.com/components/skeleton): `lc_skeleton`; [Progress and meter](https://ui.lostcoords.com/components/progress): `lc_progress`, `lc_meter`; [Table](https://ui.lostcoords.com/components/table): `lc_table`; [Description list](https://ui.lostcoords.com/components/description_list): `lc_description_list`; [List group](https://ui.lostcoords.com/components/list_group): `lc_list_section`, `lc_list_group`, `lc_list_row`, `lc_list_choice`, `lc_list_item`, `lc_list_field`, `lc_row_link`; [Keyboard key](https://ui.lostcoords.com/components/kbd): `lc_kbd`; [Code block](https://ui.lostcoords.com/components/code_block): `lc_code_block`; [Separator](https://ui.lostcoords.com/components/separator): `lc_separator`; [Carousel](https://ui.lostcoords.com/components/carousel): `lc_carousel`; [Reveal](https://ui.lostcoords.com/components/reveal): `lc_reveal`; [List motion](https://ui.lostcoords.com/components/list_motion): `lc_list_motion`; [Glass](https://ui.lostcoords.com/components/glass): `lc_glass` |
| Loading | [Lazy frame](https://ui.lostcoords.com/components/lazy_frame): `lc_lazy_frame`; [Infinite scroll](https://ui.lostcoords.com/components/infinite_scroll): `lc_infinite_scroll`; [Reorder](https://ui.lostcoords.com/components/reorder): `lc_reorder` |
| Navigation | [App header](https://ui.lostcoords.com/components/app_header): `lc_app_header`; [Dock](https://ui.lostcoords.com/components/dock): `lc_dock`; [Nav list](https://ui.lostcoords.com/components/nav_list): `lc_nav_list`; [Tabs](https://ui.lostcoords.com/components/tabs): `lc_tabs`; [Table of contents](https://ui.lostcoords.com/components/toc): `lc_toc`; [Breadcrumb](https://ui.lostcoords.com/components/breadcrumb): `lc_breadcrumb`; [Skip link](https://ui.lostcoords.com/components/skip_link): `lc_skip_link`; [Search](https://ui.lostcoords.com/components/search): `lc_search`, `lc_search_group`, `lc_search_result`; [Pagination](https://ui.lostcoords.com/components/pagination): `lc_pagination`; [Pager](https://ui.lostcoords.com/components/pager): `lc_pager`; [Sidebar](https://ui.lostcoords.com/components/sidebar): `lc_sidebar`; [Docs shell](https://ui.lostcoords.com/components/docs_shell): `lc_docs_shell`; [View transitions](https://ui.lostcoords.com/components/view_transition): `lc_view_transition_meta_tag` |
| Overlays | [Dialog](https://ui.lostcoords.com/components/dialog): `lc_dialog`, `lc_confirm_dialog`, `lc_sheet`, `lc_modal_frame`; [Snap sheet](https://ui.lostcoords.com/components/snap_sheet): `lc_snap_sheet`; [Menu](https://ui.lostcoords.com/components/menu): `lc_menu`, `lc_menu_option`, `lc_menu_radio`, `lc_menu_checkbox`, `lc_menu_group`, `lc_menu_trigger_attributes`; [Popover](https://ui.lostcoords.com/components/popover): `lc_popover`, `lc_popover_trigger_attributes`; [Tooltip](https://ui.lostcoords.com/components/tooltip): `lc_tooltip`; [Toast](https://ui.lostcoords.com/components/toast): `lc_toast`, `lc_toast_region`; [Collapsible](https://ui.lostcoords.com/components/collapsible): `lc_collapsible`; [Hotkeys](https://ui.lostcoords.com/components/hotkeys): `lc_hotkeys_dialog` |
| Layout and text | [Foundations](https://ui.lostcoords.com/components/foundations): `lc_stack`, `lc_inline`, `lc_container`, `lc_page`, `lc_split`, `lc_columns`, `lc_section`, `lc_section_header`, `lc_heading`, `lc_text`, `lc_prose` |

## What the kit gives your app

### The practices it encodes

| Practice | Guide |
| --- | --- |
| Forms and validation: `lc_form_with`, `form.field`, the error summary, live validation on the server, unsaved changes and drafts, forms in steps | [Forms](https://ui.lostcoords.com/forms) |
| Requests and failures: the pending state, a failure toast with Retry, saving once with an `Idempotency-Key`, `reportRequestFailure` | [Requests](https://ui.lostcoords.com/requests) |
| Optimistic updates or waiting: `lc_form_with optimistic:`, `lc_button busy:`, `lc-pending:` | [Requests](https://ui.lostcoords.com/requests), [Fast pages](https://ui.lostcoords.com/fast-pages) |
| Turbo: refreshes that morph, `lc_modal_frame`, lazy frames, polling, the cache | [Turbo](https://ui.lostcoords.com/turbo) |
| JavaScript: your own controllers, overlays, hotkeys; state in attributes and cleanup in `disconnect` | [JavaScript](https://ui.lostcoords.com/javascript) |
| Fast pages: what makes your own pages feel fast, each item with its tool and its check | [Fast pages](https://ui.lostcoords.com/fast-pages) |
| Motion: how long, which curve, answering at once, reduced motion, the duration and easing tokens, each rule with its source | [Motion](https://ui.lostcoords.com/motion) |
| Performance budgets: what the kit costs a page in bytes, restyles and layouts | [Performance](https://ui.lostcoords.com/performance) |
| Accessibility: each interactive component's keyboard and ARIA table, and the web rules `assert_lc_checks` holds | [Components](https://ui.lostcoords.com/components), [Checks and testing](https://ui.lostcoords.com/testing) |
| Theming: shadcn colour names, dark mode, the tokens and every `--lc-*` variable | [Theming](https://ui.lostcoords.com/theming) |
| Browser support: the browsers the kit supports and what a person sees without a newer feature | [Browser support](https://ui.lostcoords.com/browser-support) |

### The tools an app runs

The [Testing guide](https://ui.lostcoords.com/testing) explains each check and its findings.

```ruby
# test/lib/lostcoords_ui_test.rb
require "test_helper"
require "lostcoords/ui/test/checks_assertions"

class LostcoordsUiTest < ActiveSupport::TestCase
  include Lostcoords::Ui::Test::ChecksAssertions

  test("the app keeps to the kit and the web's rules") { assert_lc_checks(root: Rails.root) }
end
```

- `assert_lc_checks` runs the checks below in one test. `assert_lc_contract` fails on each `lc-*` class, `--lc-*` variable, `data-lc-*` attribute,
  controller or event the app uses that the installed version doesn't publish, and on the private
  `--_lc-*` variables.
- `assert_lc_stylesheet` fails on each rule in the app's built stylesheet that makes Chromium
  restyle the whole page, with its fix. `assert_lc_components` checks that
  `config.lostcoords_ui.components` includes every stylesheet the app renders.
- `assert_lc_views` reads the app's views, helpers, scripts and stylesheets for the kit's rules
  (its rules 1 to 5 and 8, and the general web rules of rule 6). Each finding gives `path:line`, the rule and
  the fix. `config.lostcoords_ui.allow` keeps a finding by the key it prints, with a reason, for every check (a warning too), and an entry that no finding needs fails. `assert_lc_checks(root: Rails.root)` (the test above) runs them all.
- `assert_lc_page` (`lostcoords/ui/test/page_assertions`) and `assertPage` (`page_budget.mjs`)
  hold a page to its budgets: HTML bytes, elements, Stimulus controllers, layout shift and long
  tasks while loading, a Back from the cache and the largest image's priority.
- The work budgets count restyled elements and forced layouts in Chromium's trace, so they give the
  same answer on any machine: `assert_lc_page_work`, `assert_lc_work` and `lc_trace_work` in Ruby
  (`lostcoords/ui/test/work_assertions`), and `assertPageWork`, `assertWork` and `traceWork` in
  `lib/lostcoords/ui/test/work_budget.mjs` for Playwright.
- Run `assertScreenLayout(page)` after content settles and `assertTabWalk(page)` to exercise the
  keyboard path. Rails has `assert_lc_screen_layout` and `assert_lc_tab_walk`. Use `lc-scroll-x` or
  `lc-scroll-y` in a padded parent to keep room for outlines and touch targets.
- `assertFocusRing(page)` from `@lostcoords/ui/testing` and `assert_lc_focus_ring` from
  `lostcoords/ui/test/layout_assertions` check the focused outline against clipping ancestors.
  After keyboard input, pass `{ scope: "#editor" }` or `scope: "#editor"` to focus and scroll
  through rendered controls. See [Focus rings](doc/guides/testing.md#focus-rings).
- `assertStableLayout` (`@lostcoords/ui/testing` or the gem's `lib/lostcoords/ui/test/testing.mjs`)
  and `assert_lc_stable_layout` (`lostcoords/ui/test/layout_assertions`) check that chosen elements
  stay in place across an interaction. They sample the elements and scroll offsets through the update.
- `bin/rails g lostcoords_ui:agents` writes a marked block into the app's `AGENTS.md`, or replaces
  the one there, and leaves the rest of the file alone. The block, under 8 KB, tells an agent to read
  the installed version's Markdown before using a helper or option it hasn't used. It holds the
  rules above, the option vocabulary, the Turbo and Stimulus rules, the checks to keep in the test
  suite and an index of every helper's Markdown file. Run it again after each upgrade:
  `assert_lc_agents(root: Rails.root)` (`lostcoords/ui/test/agents_assertions`) fails while the
  block is missing or from another version.
- The gem bundles its docs as Markdown for the installed version: `doc/components/<slug>.md` for
  each component page and `doc/guides/<slug>.md` for each guide, under
  `$(bundle info --path lostcoords-ui)`.
- The site publishes [`contract.json`](https://ui.lostcoords.com/contract.json) (every published
  name, as `Lostcoords::Ui::Contract.to_h` returns it),
  [`api.json`](https://ui.lostcoords.com/api.json) (each helper's options, values, defaults and
  element), [`llms.txt`](https://ui.lostcoords.com/llms.txt) (an index) and
  [`llms-full.txt`](https://ui.lostcoords.com/llms-full.txt) (every component's docs).
- Options are strict. An unknown keyword raises with the option you meant, a removed option raises
  with its replacement.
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
| `lostcoords/ui/helpers/keyboard` | `keyboardInset()`, `watchKeyboard(callback)` |
| `lostcoords/ui/helpers/modal_frame` | `showAddress(url)` |
| `lostcoords/ui/helpers/panels` | `panelFor(element)`, `delegatePanels()` |
| `lostcoords/ui/helpers/place` | `place(panel, anchor, options)` |
| `lostcoords/ui/helpers/remote_dialog` | `prepareRemoteDialog(opener, { ttl })`, `invalidateRemoteDialog(opener)` |
| `lostcoords/ui/helpers/requests` | `delegateRequests()`, `reportRequestFailure(element, { kind, status, url, retry })`, `showRevertedToast()` |
| `lostcoords/ui/helpers/root_language` | `guardRootLanguage()` |
| `lostcoords/ui/helpers/snap_sheet` | `isDrawnAsSheet(element)`, `restingHeight(element)`, `settleSheet(element, rest, { from })` |
| `lostcoords/ui/helpers/theme` | `setTheme(choice)`, `themeChoice()`, `resolveTheme(choice)` |
| `lostcoords/ui/helpers/tooltip` | `delegateTooltips()` |
| `lostcoords/ui/helpers/top_layer` | `showPopover(element)`, `hidePopover(element)` |
| `@lostcoords/ui/jsx` | `SAFE` (`Symbol.for("lostcoords.html")`), `connectLocale`, `connectHost`, `lcMenuTriggerAttributes`, `lcPopoverTriggerAttributes` |
| `lostcoords/ui/helpers/viewport` | `isSheetViewport()`, `prefersReducedMotion()` |

### The controllers the kit ships

`Lostcoords::Ui.controllers` returns each controller's identifier and the path the asset pipeline
serves it under, `{ "lc-carousel" => "controllers/lc_carousel_controller.js" }`. Use it for a script,
a registry or a preload list that names them, and don't read the gem's files on disk.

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

### Trying a local build in a TypeScript app

Build the package a release publishes, then link it (not `file:`: bun copies a `file:` dependency into
`node_modules/.bun` once, and a rebuild never refreshes it):

```sh
cd lostcoords-ui && bin/build npm --output tmp/npm-ui    # again after each change; the link follows
cd tmp/npm-ui && bun link                                 # once, registers @lostcoords/ui
cd ../../../my-app && bun link @lostcoords/ui             # once per app: node_modules/@lostcoords/ui is a symlink
```

The app's own `package.json` keeps its published range, and `bun install` in the app drops the link
(run `bun link @lostcoords/ui` again). A bundler follows the symlink to the build, which finds
`@hotwired/stimulus` in a `node_modules` above it, as the checkout has one. If an app already installed a `file:` copy,
`rm -rf node_modules/.bun/@lostcoords* node_modules/@lostcoords` and install again.

`AGENTS.md` describes how to work on the kit: `bin/ci`, the release steps, the house rules, the
size budget and the browser tests. The icon catalog and its MIT license live in
`packages/ui/icons`. To regenerate them from the pinned upstream archive, run
`ruby bin/update-icons`.
