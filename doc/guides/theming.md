# Theming

The default light and dark themes use neutral surfaces and accents, with color available for statuses and avatars. The theme has eleven color roles. After [installation](https://ui.lostcoords.com/installation), no token file is required.

## How it is styled

Every element the kit renders carries an `lc-*` class, such as `lc-button lc-button--secondary`, and every part a `data-slot`. The rules sit in the cascade layer `components.lc`, below your own component rules and every utility, so a utility you pass wins without `!important`, and changes only what it sets. The kit needs no Tailwind scan of the gem and no typography plugin for `lc_prose`.

- **Start with options**: A look is `variant:`, a colour role `tone:` (the resting one is `:default`), a scale `size:`, a corner `shape:`. A state takes its ARIA name: `pressed:`, `selected:`, `checked:`, `current:`, `busy:`. A part's attributes are `<part>_attributes:`, such as `trigger_attributes:`, `panel_attributes:` or `input_attributes:`. Anything else you pass must be an HTML attribute of the element the helper renders; a keyword no option takes raises, naming the option you meant.
- **Style the root**: The component page names the element that receives `class:`. Use app classes and utilities there for layout, type, radius or padding. For stateful colours prefer public variables such as `--lc-button-ink` and `--lc-button-bg` so hover, disabled and pending feedback can adapt. Keep focus visible and check contrast, target size and feedback in each state. A field with an icon can put the class on a wrapper. Use the documented part attributes for the input.
- **Variables restyle it**: Each component reads `--lc-*` settings (the table below). Set one with `class:` or on a wrapper. Don't write properties on `.lc-*` or `[data-slot]` selectors, and don't reach into a component's parts with arbitrary variants: those names are for the kit's own rules and change with its markup.
- **Hide it with hidden**: Kit controls are `inline-flex`, which beats the `hidden` class: pass the `hidden` attribute. Hiding at a breakpoint (`hidden sm:inline-flex`) is fine.
- **Compose in the app**: Build a local component with your own HTML, CSS and kit controls. Use layout helpers when they fit. For interactive controls, let the helper supply semantics, states and behaviour. Avoid copying its generated classes or targeting private markup.

For cards and rows with a primary link, choose `lc-feedback-quiet` to underline the title, `lc-feedback-standard` to fill the surface or `lc-feedback-elevated` to add a shadow. Keep the full utility names in a file Tailwind scans. Check that a secondary action gets its own feedback.

```erb
<%# Keep the button behaviour and adapt its corners and spacing. %>
<%= lc_button "Save", variant: :secondary, size: :sm, class: "w-full rounded-md px-3 sm:w-auto" %>

<%# A --lc-* variable restyles one component, or everything inside a wrapper. %>
<%= lc_dialog id: "export", title: "Export", label: "Export", class: "[--lc-dialog-width:40rem]" do %>…<% end %>

<%# Hide a kit control with the hidden attribute: its own display beats the hidden class. %>
<%= lc_button "Undo", hidden: !@undoable %>

<%# Your own element merges utilities with lc_tw, later classes winning. %>
<div class="<%= lc_tw("flex gap-related p-inset", @extra) %>">…</div>
```

`assert_lc_views` checks for private selectors and unsupported wiring (see the [Checks and testing guide](https://ui.lostcoords.com/testing#views)).

## Change your colors

Add overrides after the engine import in `app/assets/tailwind/application.css`. This example changes actions, links, selected states and keyboard focus to green. Soft backgrounds follow automatically. The default text color on primary buttons is white in light mode and dark in dark mode; set `--primary-foreground` if your color needs a different contrast.

```css
:root {
  --primary: oklch(46% 0.14 155);
}
html[data-theme="dark"] {
  --primary: oklch(75% 0.14 155);
}
```

Use `--background` for the page, `--card` for cards (it follows `--muted` unless you set it), `--foreground` for text and `--muted-foreground` for hints. Matching utilities include `bg-muted`, `text-muted-foreground` and `border-border`.

## Palettes

The palette button in the header tries five palettes on this site. They are a demo and not part of the kit. To use one, copy its CSS into your stylesheet and set `data-palette` on `<html>`. Every palette needs the shared rules first: they turn its colors into the theme.

Rails:

```css
:root[data-palette] {
  --background: color-mix(in oklab, var(--palette-paper) 24%, white);
  --muted: color-mix(in oklab, var(--palette-paper) 45%, white);
  --accent: color-mix(in oklab, var(--palette-paper) 64%, white);
  --foreground: color-mix(in oklab, var(--palette-ink) 78%, black);
  --muted-foreground: color-mix(in oklab, var(--foreground) 78%, var(--background));
  --primary-foreground: white;
  --primary: color-mix(in oklab, var(--palette-primary) 85%, black);
  --border: color-mix(in oklab, var(--foreground) 12%, var(--background));
  --lc-glass-fill: color-mix(in oklab, var(--background) 88%, transparent);
}

:root[data-palette][data-theme="dark"] {
  --background: color-mix(in oklab, var(--palette-ink) 25%, oklch(19% 0.004 90deg));
  --muted: color-mix(in oklab, var(--palette-ink) 35%, oklch(24% 0.006 90deg));
  --accent: color-mix(in oklab, var(--palette-ink) 45%, oklch(29% 0.008 90deg));
  --foreground: color-mix(in oklab, var(--palette-paper) 85%, white);
  --muted-foreground: color-mix(in oklab, var(--foreground) 78%, var(--background));
  --primary: var(--palette-primary-dark);
  --primary-foreground: var(--background);
}
```

```css
:root[data-palette="ivory-blue"] {
  --palette-ivory-blue-1: #ebd3a2;
  --palette-ivory-blue-2: #e2b540;
  --palette-ivory-blue-3: #1c4286;
  --palette-paper: var(--palette-ivory-blue-1);
  --palette-ink: var(--palette-ivory-blue-3);
  --palette-primary: var(--palette-ivory-blue-3);
  --palette-primary-dark: var(--palette-ivory-blue-1);
}
```

```css
:root[data-palette="coral-green"] {
  --palette-coral-green-1: #f48067;
  --palette-coral-green-2: #fbe6a0;
  --palette-coral-green-3: #112f2c;
  --palette-paper: var(--palette-coral-green-2);
  --palette-ink: var(--palette-coral-green-3);
  --palette-primary: var(--palette-coral-green-3);
  --palette-primary-dark: var(--palette-coral-green-1);
}
```

```css
:root[data-palette="rose"] {
  --palette-rose-1: #f9c1ce;
  --palette-rose-2: #7d133a;
  --palette-rose-3: #a36752;
  --palette-rose-4: #b6bfc1;
  --palette-paper: var(--palette-rose-1);
  --palette-ink: var(--palette-rose-2);
  --palette-primary: var(--palette-rose-2);
  --palette-primary-dark: var(--palette-rose-1);
}
```

```css
:root[data-palette="earth"] {
  --palette-earth-1: #ae5224;
  --palette-earth-2: #ebd3a2;
  --palette-earth-3: #635a3a;
  --palette-earth-4: #064f6e;
  --palette-paper: var(--palette-earth-2);
  --palette-ink: var(--palette-earth-3);
  --palette-primary: var(--palette-earth-4);
  --palette-primary-dark: var(--palette-earth-2);
}
```

```css
:root[data-palette="olive"] {
  --palette-olive-1: #c1c494;
  --palette-olive-2: #437742;
  --palette-olive-3: #253122;
  --palette-olive-4: #501345;
  --palette-paper: var(--palette-olive-1);
  --palette-ink: var(--palette-olive-3);
  --palette-primary: var(--palette-olive-4);
  --palette-primary-dark: var(--palette-olive-1);
}
```

TypeScript:

```css
:root[data-palette] {
  --background: color-mix(in oklab, var(--palette-paper) 24%, white);
  --muted: color-mix(in oklab, var(--palette-paper) 45%, white);
  --accent: color-mix(in oklab, var(--palette-paper) 64%, white);
  --foreground: color-mix(in oklab, var(--palette-ink) 78%, black);
  --muted-foreground: color-mix(in oklab, var(--foreground) 78%, var(--background));
  --primary-foreground: white;
  --primary: color-mix(in oklab, var(--palette-primary) 85%, black);
  --border: color-mix(in oklab, var(--foreground) 12%, var(--background));
  --lc-glass-fill: color-mix(in oklab, var(--background) 88%, transparent);
}

:root[data-palette][data-theme="dark"] {
  --background: color-mix(in oklab, var(--palette-ink) 25%, oklch(19% 0.004 90deg));
  --muted: color-mix(in oklab, var(--palette-ink) 35%, oklch(24% 0.006 90deg));
  --accent: color-mix(in oklab, var(--palette-ink) 45%, oklch(29% 0.008 90deg));
  --foreground: color-mix(in oklab, var(--palette-paper) 85%, white);
  --muted-foreground: color-mix(in oklab, var(--foreground) 78%, var(--background));
  --primary: var(--palette-primary-dark);
  --primary-foreground: var(--background);
}
```

```css
:root[data-palette="ivory-blue"] {
  --palette-ivory-blue-1: #ebd3a2;
  --palette-ivory-blue-2: #e2b540;
  --palette-ivory-blue-3: #1c4286;
  --palette-paper: var(--palette-ivory-blue-1);
  --palette-ink: var(--palette-ivory-blue-3);
  --palette-primary: var(--palette-ivory-blue-3);
  --palette-primary-dark: var(--palette-ivory-blue-1);
}
```

```css
:root[data-palette="coral-green"] {
  --palette-coral-green-1: #f48067;
  --palette-coral-green-2: #fbe6a0;
  --palette-coral-green-3: #112f2c;
  --palette-paper: var(--palette-coral-green-2);
  --palette-ink: var(--palette-coral-green-3);
  --palette-primary: var(--palette-coral-green-3);
  --palette-primary-dark: var(--palette-coral-green-1);
}
```

```css
:root[data-palette="rose"] {
  --palette-rose-1: #f9c1ce;
  --palette-rose-2: #7d133a;
  --palette-rose-3: #a36752;
  --palette-rose-4: #b6bfc1;
  --palette-paper: var(--palette-rose-1);
  --palette-ink: var(--palette-rose-2);
  --palette-primary: var(--palette-rose-2);
  --palette-primary-dark: var(--palette-rose-1);
}
```

```css
:root[data-palette="earth"] {
  --palette-earth-1: #ae5224;
  --palette-earth-2: #ebd3a2;
  --palette-earth-3: #635a3a;
  --palette-earth-4: #064f6e;
  --palette-paper: var(--palette-earth-2);
  --palette-ink: var(--palette-earth-3);
  --palette-primary: var(--palette-earth-4);
  --palette-primary-dark: var(--palette-earth-2);
}
```

```css
:root[data-palette="olive"] {
  --palette-olive-1: #c1c494;
  --palette-olive-2: #437742;
  --palette-olive-3: #253122;
  --palette-olive-4: #501345;
  --palette-paper: var(--palette-olive-1);
  --palette-ink: var(--palette-olive-3);
  --palette-primary: var(--palette-olive-4);
  --palette-primary-dark: var(--palette-olive-1);
}
```

## Choose colors by purpose

You only need to override the roles you want to change. Status colors control both text and soft feedback backgrounds.

| CSS property | Used for |
| --- | --- |
| `--background` | Page background |
| `--foreground` | Main text and headings |
| `--card` | Cards and grouped content |
| `--card-foreground` | Text on cards |
| `--popover` | Menus, popovers and dialogs |
| `--popover-foreground` | Text on menus, popovers and dialogs |
| `--primary` | Primary actions, links, selected states and keyboard focus |
| `--primary-foreground` | Text and icons on a solid primary background |
| `--secondary` | Filled controls on cards, list groups, dialogs and popovers |
| `--secondary-foreground` | Text on secondary buttons |
| `--muted` | Subtle backgrounds: badges and code |
| `--muted-foreground` | Secondary text, hints and placeholders |
| `--accent` | Filled controls on the page, hovered rows, menu items and inline code |
| `--accent-foreground` | Text on accent backgrounds |
| `--destructive` | Errors and destructive actions |
| `--success` | Successful actions and positive feedback |
| `--warning` | Warnings and items needing attention |
| `--border` | Dividers and outlines, drawn one device pixel thick |
| `--input` | Border of hovered fields and open select triggers |
| `--ring` | Keyboard focus ring; unset, it follows --primary |

## Switch themes

The dark theme and Tailwind's `dark:` variant follow `data-theme="dark"` on `<html>`. People choose light, dark or system, which follows the device's appearance. Put `lc_theme_script` in the layout's head, before the stylesheet: it applies the stored choice before the page first paints, so a dark page never flashes white. `lc_theme_switcher` renders the choice as three radios.

```erb
<%# app/views/layouts/application.html.erb, in <head> before the stylesheet %>
<%= lc_theme_script %>

<%# where people choose %>
<%= lc_theme_switcher %>
```

A choice applies at once, with no transitions running while the page changes color, and is saved in the browser under `storage_key:` (`"lostcoords_ui:theme"` by default). `<html>` keeps `data-theme` (`light` or `dark`) and `data-lc-theme-choice` through Turbo visits and morphs, and every switcher on the page shows the current choice. While the choice is system, the page follows the device's appearance as it changes. Another tab's choice applies too. The kit writes an attribute only when its value changes, so a `data-theme` your server renders costs nothing.

To keep the choice on your server, give the switcher `persist_url:`: a pick applies at once and is then sent to that address as a PATCH of `theme`, with the CSRF token when the page has one (an app whose anonymous HTML is cached has none to render, and keeps the theme in a cookie and its prefs). A request that fails shows the request toast, with Retry. Pass the saved choice back to `lc_theme_script(choice:)` and `lc_theme_switcher(value:)`, and it wins over the browser's. The script takes the request's Content Security Policy nonce. For anything else, listen for `lc-theme:change`, which has `{ choice, theme }` and is dispatched from the switcher a person used, and from the document when the device, another tab or a visit changed the theme.

```erb
<%# A pick applies at once, then goes to this address as a PATCH of theme=light, dark or system. %>
<%= lc_theme_switcher persist_url: settings_theme_path, value: Current.user.theme %>
```

```ruby
# config/routes.rb: resource :theme, only: :update, path: "settings/theme"
class ThemesController < ApplicationController
  def update
    theme = params[:theme].to_s.presence_in(%w[system light dark]) || "system"
    cookies.permanent[:theme] = theme
    Current.user&.update!(theme: theme)
    head :no_content
  end
end
```

For a control of your own, such as a menu item or one button, call `setTheme`. `lc_theme_switcher`'s variants (a segmented control, a menu, one toggle button, a switch row) are on the [theme page](https://ui.lostcoords.com/components/theme).

```javascript
import { resolveTheme, setTheme } from "lostcoords/ui/helpers/theme"

// One button that flips between light and dark
setTheme(resolveTheme() === "dark" ? "light" : "dark")
```

## Theme assets and server-rendered themes

An image only one theme shows, such as a dark logo hidden and lazy in the light theme, carries `data-lc-theme-asset="dark"` (or `"light"`). A pointer over a switcher, or focus in one, starts loading it, and a switch into its theme waits until it has decoded, a second at most, so the logo is never blank.

A server that keeps the choice and caches one page for every reader renders it with no script: `<html data-theme="system" data-lc-theme-choice="system">`. The kit's dark tokens and the `dark:` variant answer `data-theme="system"` on a dark device, so the stylesheet follows the device. Your own dark tokens take the same selector with the `lc-dark-tokens` variant. A pair of `theme-color` metas gets the chosen theme's colour, each keeping its own `media` while the choice is system, or one `lc_theme_color_meta_tag` takes the page's own background in every theme. A page whose top is a colour of its own, such as a hero over a white body, puts `data-lc-theme-color-source` on that element, and the bars follow its background instead of the body's.

```erb
<%# The dark logo loads only when a switch to dark is near, and the switch waits for it. %>
<%= image_tag "logo-dark.svg", alt: "Atlas", width: 96, height: 24, loading: "lazy", class: "hidden dark:block", data: { lc_theme_asset: "dark" } %>

<%# A page cached for every reader follows the device with no script. %>
<html data-theme="system" data-lc-theme-choice="system">

<%# The browser's bars take the page's background in every theme. %>
<%= lc_theme_color_meta_tag %>
```

```css
/* Your own dark tokens answer data-theme="dark", and "system" on a dark device. */
html {
  @variant lc-dark-tokens {
    --brand: oklch(75% 0.14 155);
  }
}
```

## Stack surfaces

The default palette uses dark ink on white in light mode and soft white on graphite in dark mode. The page uses `--background`, grouped content uses `--card` (from `--muted`), and floating content uses `--popover`. Secondary buttons, filled toggles and filled select triggers use `--accent` on the page and `--secondary` on grouped surfaces. Set `--lc-pill-bg` to change that tint. Outlined choices use it on hover and rest on `--lc-surface` or the page background.

For a dense view, start with one page surface. Align headings and rows, group related values with spacing and use `--border` for dividers. Reserve a separate fill for a group that needs to stand apart. For a stronger field outline, set `--lc-field-edge: var(--input)` on the form.

Set `--primary` and `--primary-foreground` together on `:root` in unlayered app CSS after the kit. Check the pair in both themes. Give selected navigation its own fill with `--lc-nav-indicator` on the nav list. Keyboard focus uses the primary color by default. Set `--ring` for an independent focus color. The eleven Radix Gray steps remain available in both themes.

A custom surface can set `--lc-surface` to its fill so details such as avatar cutouts match the surface beneath them.

## Fonts, corners and shadows

Load your font, then set the body and heading families. The defaults use system fonts.

```css
:root {
  --font-sans: "Inter", ui-sans-serif, system-ui, sans-serif;
  --font-display: "Inter", ui-sans-serif, system-ui, sans-serif;
}
```

Set radius variables on `body` for controls and cards. `rounded-full` buttons keep their pill shape. `--lc-shadow` controls the shared surface shadow.

```css
:root {
  --radius: 0.375rem;
  --lc-shadow: 0 2px 12px rgb(0 0 0 / 0.08);
}

html[data-theme="dark"] {
  --lc-shadow: 0 2px 12px rgb(0 0 0 / 0.3);
}
```

For one component, set its `--lc-*` setting (below). See [Foundations](https://ui.lostcoords.com/components/foundations) for typography, Japanese text and spacing.

Browse the [color roles, typography, spacing and appearance settings](https://ui.lostcoords.com/components/foundations#tokens) for defaults, current theme values and page-scoped override names.

## Component settings

Each component reads a few `--lc-*` properties of its own. Set one on the component with `class:`, such as `[--lc-dialog-width:40rem]`, or on a wrapper for everything inside it. Names that start `--_lc-` are the kit's working values: they change without notice, so don't set or read them.

| CSS property | Value | Used for |
| --- | --- | --- |
| Avatar |  |  |
| `--lc-avatar-size` | `2rem` | Size of an avatar; size: sets it, and a stack sets it for every avatar inside |
| `--lc-avatar-bg` | `a soft primary` | Fill behind initials; color: sets it from a name |
| `--lc-avatar-color` | `a dark primary` | Initials |
| `--lc-avatar-font-size` | `37.5% of the size` | Size of the initials |
| `--lc-avatar-tracking` | `0.05em` | Letter spacing of the initials |
| `--lc-avatar-border` | `0` | Width of the cutout around an avatar, in the fill of the surface it sits on; a stack sets it |
| `--lc-avatar-ring-gap` | `2` | How far a ringed photo starts from the edge, in ring widths |
| `--lc-avatar-stack-overlap` | `0.375rem` | How far each avatar in a stack covers the one before |
| `--lc-avatar-stack-padding` | `0.25rem` | Padding around a stack's row |
| Badge |  |  |
| `--lc-badge-bg` | `the tone's soft fill; with the default tone, a card's tile fill or --muted` | Badge fill |
| `--lc-badge-ink` | `the tone's text` | Badge text and icon |
| Button |  |  |
| `--lc-button-bg` | `the variant's fill` | Button and icon button fill |
| `--lc-button-ink` | `the variant's text` | Button and icon button text and icon |
| `--lc-button-hover-bg` | `the fill mixed 6% toward the text, or 4% for secondary hover` | Fill while hovered, pressed or open |
| `--lc-button-hover-ink` | `var(--lc-button-ink)` | Text while hovered or open |
| `--lc-button-padding` | `4 spacing steps (3 at sm, 5 at lg)` | Inline padding of a button, an icon trimming half a step on its side; a chip that holds more takes less |
| `--lc-button-radius` | `a pill` | Corners of a button and an icon button |
| Card |  |  |
| `--lc-card-edge` | `var(--border)` | Color of the line around a card |
| `--lc-card-edge-width` | `0` | Width of the line around a card; tone: :destructive draws one |
| `--lc-card-padding` | `var(--spacing-inset)` | Padding of a card and the gap between its children at padding: :md, which it passes on as --spacing-inset; sm is 1rem and lg 1.5rem |
| `--lc-card-padding-end` | `the padding` | Inline-end padding, for a card whose action sits flush at that edge |
| `--lc-card-radius` | `var(--radius-3xl)` | Corners of a card, such as 0 for one that runs to the edge of a phone |
| `--lc-card-shadow` | `none` | Shadow under a card |
| `--lc-card-surface` | `var(--card)` | Fill of a card at rest, such as var(--background) for an interactive card on the page's fill |
| `--lc-card-hover-surface` | `var(--accent)` | Fill of an interactive card under the pointer or with data-hovered |
| Glass |  |  |
| `--lc-glass-blur` | `12px on phones, 24px from sm` | Blur radius of the backdrop behind a glass surface |
| `--lc-glass-menu-edge` | `var(--lc-glass-edge)` | Edge of a menu or picker, the shared edge unless set |
| `--lc-glass-menu-rim` | `var(--lc-glass-rim)` | Rim of a menu or picker, the shared rim unless set |
| `--lc-glass-saturate` | `180% on phones and 160% from sm in light, 140% in dark` | Saturation of the backdrop behind a glass surface; less keeps a coloured control behind it from smudging |
| Spacing |  |  |
| `--lc-section-spacing` | `clamp(2rem, 1.2rem + 2vw, 3rem)` | The step of gap-section, p-section and the section layouts, which a region sets to keep its own, such as 2rem in a narrow column |
| `--lc-region-spacing` | `clamp(4rem, 2.9rem + 4vw, 6rem)` | The same for gap-region |
| Skeleton |  |  |
| `--lc-skeleton-height` | `4 spacing steps, a line of text` | Height of a skeleton, which height: sets |
| `--lc-skeleton-radius` | `var(--radius-xl)` | Corners of a skeleton, which shape: sets |
| Dialog |  |  |
| `--lc-dialog-width` | `32rem` | Width of a dialog from sm up; size: sets it, and a context dialog is 22rem |
| `--lc-dialog-body-padding` | `var(--spacing-inset)` | Padding of a dialog's body; 0 lets a sidebar and a pane run to the dialog's edges |
| `--lc-remote-dialog-body-size` | `24rem, capped at 55dvh` | Reserved height of the remote body. It stays the same as the content arrives and taller content scrolls |
| `--lc-dialog-title-font` | `var(--font-display)` | Font of a dialog's title, such as a wordmark |
| `--lc-dialog-title-size` | `var(--text-subheading)` | Size of a dialog's title |
| `--lc-dialog-title-leading` | `var(--text-subheading--line-height)` | Line height of a dialog's title, such as 1 for a wordmark set solid |
| `--lc-dialog-origin` | `center` | Where a context dialog grows from as it opens |
| Sidebar |  |  |
| `--lc-sidebar-width` | `16rem` | Width of the panel beside the workspace and in its side sheet |
| Docs shell |  |  |
| `--lc-docs-shell-sidebar-width` | `13rem` | Width of the sidebar, from lg |
| `--lc-docs-shell-contents-width` | `11rem` | Width of the contents column, from xl |
| Sheet |  |  |
| `--lc-sheet-bg` | `var(--popover)` | Fill of a phone sheet or floating dialog; a wide modal uses --background |
| `--lc-sheet-padding-block-end` | `env(safe-area-inset-bottom)` | Padding under a sheet and a drawer; 0 where a sticky action bar of yours clears the home indicator |
| `--lc-sheet-radius` | `3rem / 2.25rem` | Phone sheet top corners with continuous shape support / rounded fallback |
| Snap sheet |  |  |
| `--lc-snap-sheet-*` | `6rem, 50dvh, the screen less its top edge` | Visible height at each rest, in a length: --lc-snap-sheet-peek, --lc-snap-sheet-half and --lc-snap-sheet-full |
| Dock |  |  |
| `--lc-dock-size` | `4rem` | Height of the dock and its action |
| `--lc-dock-bottom` | `0.75rem or the safe area` | Distance from the bottom of the screen |
| `--lc-dock-edge` | `1rem or the safe area` | Distance from the sides of the screen |
| `--lc-dock-room` | `the dock's height and gaps` | Room the dock takes at the bottom, for the page's own bottom padding to read |
| Emoji picker |  |  |
| `--lc-emoji-cell` | `2.25rem; a touch target (2.75rem) on touch screens` | Smallest cell in the emoji grid |
| Input |  |  |
| `--lc-field-edge` | `color-mix(in oklab, var(--border) 70%, var(--input))` | The resting edge of outlined fields. Use var(--input) for a stronger edge or transparent with a contrasting --lc-field-fill. Hover and invalid states keep their own edges |
| `--lc-field-font-size` | `1rem` | The text size of a text field, textarea and select, apart from the control's height (size:). Under 1rem, iOS zooms in as the field takes focus |
| Icon badge |  |  |
| `--lc-icon-badge-size` | `2.5rem` | Size of an icon badge; size: sets it |
| `--lc-icon-badge-font-size` | `half the size` | Size of the icon or emoji inside |
| Navigation |  |  |
| `--lc-nav-indicator` | `var(--accent)` | Fill that marks the current link |
| `--lc-nav-dock-indicator` | `var(--lc-nav-indicator)` | The same mark in the dock |
| Menu and popover |  |  |
| `--lc-panel-distance` | `0.25rem` | How far a menu or popover travels toward its trigger as it opens; it comes from the side it opens on |
| `--lc-panel-scale` | `0.98` | The size a menu or popover grows from as it opens |
| `--lc-panel-duration` | `var(--lc-duration-enter-sm)` | How long a menu or popover takes to open |
| `--lc-panel-ease` | `var(--lc-ease-decelerate)` | The easing of its opening, such as a spring |
| `--lc-panel-exit-duration` | `var(--lc-duration-exit-sm)` | How long it takes to close |
| Progress and meter |  |  |
| `--lc-progress-fill` | `var(--primary)` | Fill of a progress bar with the default tone |
| `--lc-progress-track` | `a 12% text tint` | Track behind a progress bar or a meter |
| `--lc-meter-fill` | `var(--primary)` | Fill of a meter without low:, high: or optimum: |
| `--lc-meter-optimum` | `var(--success)` | Fill of a graded meter in its best range |
| `--lc-meter-suboptimum` | `var(--warning)` | Fill of a graded meter in the range beside its best |
| `--lc-meter-even-less-good` | `var(--destructive)` | Fill of a graded meter in its worst range |
| Picker panel |  |  |
| `--lc-picker-panel-width` | `22rem` | Width of a picker panel from sm up; size: :lg makes it 28rem |
| Reveal |  |  |
| `--lc-reveal-duration` | `600ms` | How long lc_reveal takes to rise and fade in |
| `--lc-reveal-distance` | `1rem` | How far below its place lc_reveal starts |
| List motion |  |  |
| `--lc-motion-lit` | `var(--accent)` | The colour a saved or added row is lit in, fading over 1.2 seconds |
| `--lc-motion-gap` | `0` | The space a row's open or close takes with it when rows are spaced by a margin of their own, as a negative length (-1rem for 1rem) |
| Search |  |  |
| `--lc-search-backdrop` | `var(--lc-scrim-veil)` | Veil over the blurred page behind an open search |
| `--lc-search-bar-bg` | `glass; solid when anchored:` | Fill of the open search's field bar |
| `--lc-search-bar-height` | `3.5rem, 4rem from sm; anchored:, its box's height` | Height of the open search's field bar |
| `--lc-search-panel-bg` | `glass; solid when anchored:` | Fill of the results under the field |
| Spinner |  |  |
| `--lc-spinner-color` | `currentcolor` | The spinner's turning arc |
| `--lc-spinner-track` | `transparent` | The quarter of the ring the arc leaves open |
| Switch |  |  |
| `--lc-switch-thumb` | `var(--background)` | Thumb of an unchecked switch; its track is --lc-switch-track |
| `--lc-switch-checked-track` | `var(--primary)` | Track of a checked switch |
| `--lc-switch-checked-thumb` | `var(--primary-foreground)` | Thumb of a checked switch |
| Table |  |  |
| `--lc-table-rule` | `var(--border)` | Color of the rules between rows |
| `--lc-table-selected` | `a faint primary` | Fill of a selected row |
| Toggle group |  |  |
| `--lc-toggle-selected-bg` | `var(--background)` | Fill of the selected segment |
| `--lc-toggle-selected-shadow` | `an edge and a small shadow` | Edge and shadow of the selected segment |
| `--lc-toggle-group-inset` | `1 spacing step` | How far a scrolling pills row reaches past its group on the inline sides, and the padding that keeps a focus ring whole; the page's gutter runs it to the edge with its first pill on the gutter |
| Rating |  |  |
| `--lc-rating-color` | `var(--warning)` | Fill of the chosen and shown stars; the others are --input |
| Carousel |  |  |
| `--lc-carousel-slide-size` | `100%` | Width of a slide, as a share of the row; less shows the next slide's edge |
| `--lc-carousel-gap` | `var(--spacing-related)` | Space between slides |

## Motion

Motion follows the device's reduced-motion setting, and your app's own: `<html data-motion="reduced">` stops the kit's movement (`motion-safe:` and `motion-reduce:`, the kit's and yours, answer it), and `data-motion="none"` also sets the kit's timings (every duration token, `--lc-duration-row` and the others) to `0s`. Any other value leaves it to the device, and a device that asks for reduced motion keeps it whatever the app says. The [Motion guide](https://ui.lostcoords.com/motion) has the rules and the tokens. Your scripts read both through `prefersReducedMotion()` from `lostcoords/ui/helpers/viewport`. A spinner keeps turning everywhere: a still one reads as a page that has hung.

Online: https://ui.lostcoords.com/theming
