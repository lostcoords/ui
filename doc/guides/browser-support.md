# Browser support

The kit is built for Safari 17.5, Chrome 122, and Firefox 128 and every later version: its floor. Where it uses something newer, a browser without it mostly gets a plainer version of the same component. Each feature below says what a person sees in a browser that lacks it.

## The floor

- **Safari**: Safari 17.5 and later
- **Chrome**: Chrome 122 and later
- **Firefox**: Firefox 128 and later

These versions came out between February and July 2024. On an iPhone or an iPad almost every browser uses Safari's engine, so there the version of iOS is the one that counts. Safari on iOS before 18.3 doesn't close a popover on a tap outside it. The kit doesn't rely on that: its menus, popovers, tooltips and combobox lists are manual popovers, and the kit closes them itself when a press starts outside them.

An app can turn away older browsers with the same list: `allow_browser versions: Lostcoords::Ui::BROWSERS` in its `ApplicationController`. The [installation guide](https://ui.lostcoords.com/installation#requirements) says what Rails' `:modern` lets through.

## Above the floor

The versions are the first of each browser with the feature, from MDN's browser compatibility data. A browser that isn't named doesn't have it yet.

### @starting-style

Chrome 117, Safari 17.5, Firefox 129

Firefox 128 shows dialogs, sheets, popovers, tooltips, toasts, the dock and a table's selection bar at once, without their entry animation. They still leave with their exit.

### Transitions of overlay

Chrome 117

A dialog, sheet, menu, popover or tooltip that closes would leave the top layer, and the screen, before its exit played. The kit keeps it open in its closed pose (data-closing) until the exit ends, so it leaves the same way in every browser.

### ::details-content

Chrome 131, Safari 18.4, Firefox 143

A collapsible's content doesn't fade or slide in as it opens. The collapsible still eases open and shut: the kit animates its height from a script.

### interpolate-size

Chrome 129

Nothing you can see: a collapsible eases to its content's height in CSS where it can, and elsewhere the kit eases it between heights it measures.

### <details name>

Chrome 120, Safari 17.2, Firefox 130

Nothing you can see: in Firefox 128 and 129 the kit closes the other collapsibles of a group: itself, so an accordion works the same.

### Anchor positioning

Chrome 125 (anchor-scope 131), Safari 26, Firefox 147

A menu, popover, tooltip, combobox list or emoji picker is placed beside its trigger by a script as it opens, and the page holds still while it is open. The indicator of a nav list's current link, of a segmented toggle group's choice and of the selected tab doesn't slide: the item draws its own mark. Firefox places by anchor but moves an anchored inset at once rather than through its transition, so there (-moz-appearance tells it apart) a nav list slides its indicator by script.

### Scroll-driven animations

Chrome 115, Safari 26, Firefox 159

lc_app_header shows its glass from the top of the page, rather than fading it in once the page has scrolled. A nav list that scrolls sideways, and lc-scroll-fade-x, don't fade at their edges. Where anchor positioning works, an open menu or popover scrolls over the sticky header and the dock rather than passing under them.

### field-sizing

Chrome 123, Safari 26.2, Firefox 152

lc_textarea(autogrow: true) keeps its height and can be resized by hand. A date or time in an lc_list_field is as wide as the browser makes the field.

### content-visibility: auto

Chrome 85, Safari 26, Firefox 125

The emoji picker styles and lays out its whole catalog as it opens, rather than the emoji near the screen, so it opens more slowly on a phone.

### View transitions

Chrome 111, Safari 18, Firefox 144

With lc_view_transition_meta_tag, a Turbo visit swaps the page at once, without the cross-fade, and elements named with transition_name: don't move to their place on the new page.

### CloseWatcher

Chrome 126, Firefox 149; Safari 27.3, in beta in December 2026

Android's Back button or gesture leaves the page rather than closing an open menu or popover. Escape and a press outside still close it, and a dialog closes on Back in every browser.

### Web Share

Safari 12.1, Chrome 128 (on Android, 61); not Firefox

lc_copy_button(share:) copies the link, as a copy button does, rather than opening the share sheet.

### corner-shape

Chrome 139; Safari 27.3, in beta in December 2026

Cards, alerts, badges, square buttons and the kit's other surfaces have round corners rather than squircles.

### word-break: auto-phrase

Chrome 119

A Japanese heading wraps between any two characters, as Japanese text usually does, rather than between phrases.

### round()

Chrome 125, Safari 15.4, Firefox 118

Chrome 122 to 124 can draw an avatar's ring (ring: true) a fraction of a pixel thinner or thicker than other browsers do.

## How the kit keeps to it

House rules`bin/house-rules` fails on a stylesheet that uses anchor positioning, a scroll-driven animation, `field-sizing`, `interpolate-size` or another feature above the floor outside an `@supports` block, unless a `browser-compat: enhancement` comment on its line says nothing depends on it. This pageA test reads every `@supports` condition, enhancement and feature check in the kit's stylesheets and scripts, and fails until this page lists the feature with what a person sees without it, or while it lists one every browser at the floor has. One floor`Lostcoords::Ui::BROWSERS` is the floor. The house rules, this page, the installation guide, `llms.txt`, `api.json` and the README read it or are checked against it, so a test fails where any of them names another version. Three enginesEvery browser test runs in Chromium, WebKit and Firefox.

Online: https://ui.lostcoords.com/browser-support
