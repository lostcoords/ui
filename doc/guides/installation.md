# Installation

RailsERB helpers TypeScriptTSX components

Rails:

## Rails with Turbo

Use Ruby 4.0 and Rails 8.1 or later with Propshaft, importmap, Stimulus and `tailwindcss-rails` 4.4 or later. Tailwind CSS v4 is required: it compiles the component styles and the utilities in your views. A Rails app created with Tailwind includes this setup.

The kit is built for Safari 17.5, Chrome 122, Firefox 130 and later ([browser support](https://ui.lostcoords.com/browser-support)). `Lostcoords::Ui::BROWSERS` holds that list in the shape Rails' `allow_browser` takes, so an app can turn older browsers away with it:

```ruby
class ApplicationController < ActionController::Base
  allow_browser versions: Lostcoords::Ui::BROWSERS
end
```

Rails' own `versions: :modern` also lets in Safari 17.2 to 17.4, Chrome 120 and 121, Firefox 121 to 129 and Opera 106 and 107, which the kit doesn't support. Chrome on an iPhone reports its own version rather than the version of iOS it runs on, so neither list turns it away on iOS before 17.5.

## 1. Add the gem

Add this to your `Gemfile`, then run `bundle install`.

```ruby
gem "lostcoords-ui", "~> 0.31.0"
```

The engine makes all `lc_*` helpers available to views. There are no per-component Ruby or JavaScript imports. Commit `Gemfile.lock` to pin the version your app uses.

## 2. Add the stylesheet

For a new app, save the [starter stylesheet](https://ui.lostcoords.com/starter.css) as `app/assets/tailwind/application.css`. The engine import includes the default light and dark theme.

```css
@import "tailwindcss";
@import "../builds/tailwind/lostcoords_ui.css";
```

For an existing app, keep your Tailwind imports and add the engine import after them:

```css
@import "../builds/tailwind/lostcoords_ui.css";
```

For forms and buttons alone, replace the full kit import with `@import "../builds/tailwind/lostcoords_ui_controls.css";`. Use the full import for dialogs, navigation, tables or lists. To apply the kit’s typography to bare headings and inline code across your app, add `@import "../builds/tailwind/lostcoords_ui_document.css";` after either entry.

Run `bin/rails tailwindcss:build`. The build generates that import path from the installed gem. Components work with the defaults immediately. To customize colors or fonts, add overrides after the import using the [theming guide](https://ui.lostcoords.com/theming).

An app that renders only some components can import only their stylesheets: name them by helper in `config.lostcoords_ui.components` (`bin/rails lostcoords_ui:used_components` prints the list for your app's source) and import `../builds/tailwind/lostcoords_ui_components.css` instead. `assert_lc_components(root: Rails.root)` in a test keeps the list whole.

## 3. Load the assets

Your layout needs the compiled Tailwind stylesheet and importmap tags. Keep your existing tags if they already load these assets. To fetch a page's modules in one round trip, use the preload tags in the [Performance guide](https://ui.lostcoords.com/performance#modules) instead of `javascript_importmap_tags`.

```erb
<%= stylesheet_link_tag "tailwind", "data-turbo-track": "reload" %>
<%= javascript_importmap_tags %>
```

The engine pins its modules and its controllers under your `controllers/*` key, so `lazyLoadControllersFrom("controllers", application)` registers them as `lc-dialog`, `lc-tabs` and so on, each fetched the first time its markup appears. A `pin` of yours with one of their names wins. The gem's modules have no comments, a third fewer bytes over the network; the [repository's](https://github.com/lostcoords/ui/tree/main/packages/ui/js) have them.

```javascript
// app/javascript/application.js
import "@hotwired/turbo-rails"
import "controllers"
import "lostcoords/ui"

// app/javascript/controllers/index.js
import { lazyLoadControllersFrom } from "@hotwired/stimulus-loading"
import { application } from "controllers/application"

lazyLoadControllersFrom("controllers", application)
```

`import "lostcoords/ui"` is a small core (about 13 KB gzipped): it makes `aria-disabled` controls ignore a click, follows Turbo's requests (see [Requests](https://ui.lostcoords.com/requests)), routes `data-turbo-confirm` through `lc_confirm_dialog`, copies from every `lc_copy_button`, marks Apple platforms for `lc_kbd`, and skips Turbo's writes of an unchanged `<html lang>` and `dir`. Every other behaviour (tooltips, menus, dialogs, live validation, unsaved changes, polling, the theme, hotkeys and more) loads the first time its markup is on the page, from the first load or a Turbo visit, frame or stream. A press on that markup while its module is on the way is held and sent once it has started.

Render these once in the layout. `lc_hotkeys_dialog` lists the page's shortcuts when a person presses `?` (see [Hotkeys](https://ui.lostcoords.com/javascript#hotkeys)).

```erb
<%# app/views/layouts/application.html.erb, before </body> %>
<%= lc_toast_region %>
<%= lc_confirm_dialog %>
<%= lc_hotkeys_dialog %>  <%# on pages with keyboard shortcuts %>
```

The kit's text is translated under `lostcoords.ui.*` in English, Japanese and Spanish. A locale file of yours overrides any of it, and a locale the kit doesn't ship reads in English.

## 4. Use a component

```erb
<%= lc_button "Create project", icon: "plus" %>
```

Helpers render native HTML. Use `class:` for additional utilities, `data:` and `aria:` for attributes, and blocks for custom content. Browse the [button examples](https://ui.lostcoords.com/components/button) to see variants, sizes, links and Rails forms.

## 5. Tell your agents

If coding agents write your views, run the generator. It writes a block into `AGENTS.md`, and creates the file if there is none. The block tells an agent to read the installed version's docs before using a helper or option, and holds the kit's rules, the checks to keep and an index of every helper's Markdown in the gem. Run it again after each upgrade. `assert_lc_agents` fails until you do (see [Testing](https://ui.lostcoords.com/testing#agents)).

```shell
bin/rails g lostcoords_ui:agents
```

To own a component outright, eject it. `bin/rails g lostcoords_ui:eject lc_badge` copies the helper file that holds the component (`lib/lostcoords_ui/ejected/badge_helper.rb`, with every component in that file: ejecting `lc_radio` takes `lc_checkbox` and `lc_switch` too), the stylesheets that style its classes (`app/assets/tailwind/lostcoords_ui/ejected/badge.css`) and its Stimulus controllers (`app/javascript/controllers/lc_sheet_controller.js`, which replaces the kit's by its name). Nothing else needs to change: the kit includes the app's helper file after its own so its `lc_badge` wins, imports the app's stylesheet where the kit's would go, and the app's controller shadows the kit's. The generator switches the full import from `lostcoords_ui.css` to `lostcoords_ui_components.css` so it uses the app's copy. The generated `lostcoords_ui_controls.css` also uses ejected stylesheets for the controls it includes. The copy declares its own options (a second `Badge` in `Lostcoords::Ui::Ejected`), so change them there, and `assert_lc_views` checks the app against the copy's options, not the kit's. A server that reloads code (development) loads an edited copy on the next request, and one ejected while it runs; production boots with the copies it has. A copy no longer follows the kit: after an upgrade, compare it with the new version's file (`bundle info --path lostcoords-ui`), or delete the copies to go back.

```shell
bin/rails g lostcoords_ui:eject lc_badge
```

TypeScript:

## TypeScript with htmx

Any TypeScript server that renders JSX to a string works. You need Tailwind CSS v4, htmx 4.0.2 or later, and a bundler that splits code into chunks (`bun build --splitting` or esbuild's). The kit is built for Safari 17.5, Chrome 122, Firefox 130 and later, as on Rails.

## 1. Install the package

```shell
bun add @lostcoords/ui htmx.org @hotwired/stimulus
```

It is one package, and its version matches the gem's. Stimulus is a peer dependency: the app owns it, so the kit's controllers and the app's share one copy.

## 2. Add the stylesheet

```css
@import "tailwindcss";
@import "@lostcoords/ui/css";
```

For forms and buttons alone, replace the full kit import with `@import "@lostcoords/ui/css/controls.css";`. Use the full import for dialogs, navigation, tables or lists. To apply the kit’s typography to bare headings and inline code across your app, add `@import "@lostcoords/ui/css/document.css";` after either entry.

The import includes the default light and dark theme. Change colours and fonts as the [theming guide](https://ui.lostcoords.com/theming) describes.

## 3. Connect your server

Call these once at startup. The kit calls each getter on every render, so it can read the request being rendered. Without them the kit renders English.

```tsx
import { connectHost, connectLocale } from "@lostcoords/ui/jsx"

connectLocale(() => request.locale)
connectHost(() => ({ path: request.path, query: request.query, catalogPath: "/emoji/catalog.json" }))
```

Keep the setup above unless your tsf version accepts `plugins` in `new App`. When it does, use the plugin in `config/app.ts`. Pass your existing host getter and translation overrides as `lostcoordsUi({ host, packs })`. It connects the request's locale, path and query, tells `ctx.validating` and `ctx.touchedFields` about live validation, and leaves the kit's `lc-*` controllers out of the check of your views.

```typescript
// config/app.ts
import { lostcoordsUi } from "@lostcoords/ui/tsf"

export const application = new App({ routes: router, root: `${import.meta.dir}/..`, plugins: [lostcoordsUi()] })
```

## 4. Load the htmx host

The browser entry imports htmx first and the kit's host second. The host starts Stimulus, and loads each controller and behaviour the first time its markup is on the page.

```javascript
// app/client.ts
import "htmx.org"
import "@lostcoords/ui/hosts/htmx"
```

Build it with code splitting. Without it, one bundle holds the whole kit.

```shell
bun build app/client.ts --splitting --outdir public/assets
```

The [htmx guide](https://ui.lostcoords.com/htmx) covers what the host does for each request.

## 5. Render once in the layout

```tsx
// app/layout.tsx
import { LcToastRegion } from "@lostcoords/ui/jsx"

<body hx-boost="true">
  {children}
  <LcToastRegion id="lc-toasts" requests />
  <script type="module" src="/assets/client.js"></script>
</body>
```

The region shows toasts, and with `requests` the failure toast for a request that got no answer. A request that answers 400 or more with nothing swapped shows it too.

## 6. Use a component

```tsx
<LcButton icon="plus" hx-post="/projects">Create project</LcButton>
```

Options are camelCase props, the content is the children, and the element's own attributes, `hx-*` included, go on it. A prop the component doesn't have throws, and says which one you meant. Browse the [button examples](https://ui.lostcoords.com/components/button) and switch them to TSX.

## 7. Check your views

```shell
bunx lc-check
```

`lc-check` scans `app/` by default and fails on an empty scan. For other trees use `--include` with quoted globs. It reads your `.tsx` files for the kit's [rules](https://ui.lostcoords.com/testing), as `assert_lc_views` reads ERB: a kit class written by hand, an icon-only button without a label, an image without alt. `checkViews({ root })` does the same from a test.

If coding agents write your views, add the kit's block to `AGENTS.md`. It holds the rules and the checks to keep. Run the command again after each upgrade. With `--check` it fails while the block is stale.

```shell
bunx lc-check --agents
```

Online: https://ui.lostcoords.com/installation
