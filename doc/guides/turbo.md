# Turbo

The kit's components keep their state through Turbo's visits, morphs, frames and cache. This guide shows what the kit does at each of those points, and what your own code needs to do. Frames, polling and infinite scroll load pages from your server; their examples on these static docs load exported pages instead.

## The layout

A layout that uses every part of this guide. Each line is explained below.

```erb
<%# app/views/layouts/application.html.erb %>
<head>
  <%= csrf_meta_tags %>
  <%= csp_meta_tag %>
  <%= turbo_refresh_method_tag :morph %>
  <%= turbo_refresh_scroll_tag :preserve %>
  <%= lc_view_transition_meta_tag %>
  <%= stylesheet_link_tag "tailwind", "data-turbo-track": "reload" %>
  <%= javascript_inline_importmap_tag %>
  <%= lc_module_preload_tags %>
  <%= javascript_import_module_tag "application" %>
  <%= yield :head %>
</head>
<body>
  <%= yield %>
  <%= lc_modal_frame { yield :modal } %>
  <%= lc_toast_region id: "toasts", requests: true %>
  <%= lc_confirm_dialog %>
  <%= lc_hotkeys_dialog %>
  <%= lc_controller_preload_tags %>
</body>
```

## Page refreshes that morph

With `turbo_refresh_method_tag :morph`, a redirect back to the same page, or a broadcast refresh, morphs the page against the server's HTML. The server's HTML has none of the state a script set: an open menu, the selected tab, the step of a form. The kit's components keep theirs. Open dialogs, menus and popovers stay open, tabs, form steps and collapsibles stay where they were, and a form keeps its unsaved state.

A controller of yours keeps an attribute through a morph with `host.keep(element, names)` (from `lostcoords/ui/helpers/host`). It returns the function that lets the attribute go, for `disconnect()`. One listener serves every caller. It works on an element the morph keeps, so give the element an id when the list around it can change.

```javascript
// app/javascript/controllers/disclosure_controller.js
import { Controller } from "@hotwired/stimulus"
import { host } from "lostcoords/ui/helpers/host"

export default class extends Controller {
  static targets = ["button", "panel"]

  connect() {
    this.releases = [
      host.keep(this.buttonTarget, ["aria-expanded"]),
      host.keep(this.panelTarget, ["hidden"]),
    ]
  }

  disconnect() {
    for (const release of this.releases) release()
  }

  toggle() {
    const open = this.panelTarget.hidden
    this.panelTarget.hidden = !open
    this.buttonTarget.setAttribute("aria-expanded", open)
  }
}
```

To keep a whole element as it is, with everything inside it, give it an id and `data-turbo-permanent`.

## Dialogs in frames

`lc_modal_frame` in the layout is the frame (`id: "modal"`) for dialogs that load over whatever page is showing. A link into it (`data-turbo-frame="modal"`) starts loading as it is pressed. When the answer's frame holds an `lc_dialog` or `lc_sheet` with `open: true`, the dialog opens as it arrives. When it closes, it plays its exit and leaves the frame, and the frame forgets its `src`, so the same link loads it again (`keep_in_frame: true` leaves it there for a trigger to open again).

```erb
<%# The layout renders lc_modal_frame { yield :modal } once. %>
<%= link_to "Settings", edit_settings_path, data: { turbo_frame: "modal" } %>

<%# app/views/settings/edit.html.erb: the dialog, open as it arrives. On a visit of its own
    the page behind it renders with the frame filled in, at that page's address. %>
<% content_for :modal, flush: true do %>
  <%= lc_dialog id: "settings", title: "Settings", trigger: false, open: true, page_url: project_path do %>
    …
  <% end %>
<% end %>
<%= turbo_frame_request? ? lc_modal_frame { yield :modal } : render(template: "projects/show") %>
```

To open a shell while its body loads, put `lc_modal_frame remote_dialog: true` inside a closed dialog, and link to the normal page with `data-lc-remote-dialog` naming that dialog. The GET sends the body's id as `Turbo-Frame`. Return a frame with that id around the content. The [dialog examples](https://ui.lostcoords.com/components/dialog) show the shell and placeholder.

On a visit of the dialog's own address, render the page behind it with the frame filled in and `page_url:` that page: the address bar and Turbo take it, so a reload or a save's refresh shows that page and morphs. A frame a link filled keeps the address as it is. A context dialog (`variant: :context`) loaded into the frame opens beside the link that loaded it. A stream that empties or removes an open dialog that arrived (`turbo_stream.update "modal"` after a save) lets it play its exit first.

A morph keeps the dialog open and modal. Back brings the page back with the dialog closed, and the frame doesn't load it again. When a frame's answer replaces the dialog with the next step of the same task, each step hands focus back to what opened the first. The [dialog page](https://ui.lostcoords.com/components/dialog) has a live example.

## Prepare a remote body

An Add expense sheet can start its body GET when someone opens the actions menu, points to Add expense or tabs to the link. Call `prepareRemoteDialog(opener, { ttl })` after the closed shell and its opener are on the page. The kit uses the same host response as a normal open. Ready content fills the opened shell immediately. While a claimed request is still pending, the shell shows its usual placeholder.

```javascript
import {
  invalidateRemoteDialog,
  prepareRemoteDialog,
} from "lostcoords/ui/helpers/remote_dialog"

// Pass the Add expense link and the page controller's lifetime signal.
export function prepareExpenseSheet(addExpense, signal) {
  const prepare = () => prepareRemoteDialog(addExpense, { ttl: 3000 })
  addExpense.addEventListener("pointerenter", prepare, { signal })
  addExpense.addEventListener("focus", prepare, { signal })

  // The app dispatches these when its mobile menu opens or a write succeeds.
  document.addEventListener("expenses:actions-open", prepare, { signal })
  document.addEventListener("expenses:saved", () => invalidateRemoteDialog(addExpense), {
    signal,
  })
}
```

The same page, destination and body can reuse a preparation once. Repeated intent for the same destination shares its request. Preparing another destination for the same shell replaces it. The lifetime is measured from the first preparation, defaults to 5,000 milliseconds and accepts positive durations up to 40,000. The promise resolves to true when usable HTML is ready, or false if preparation was skipped, canceled or failed.

Call `invalidateRemoteDialog(opener)` after a successful write that changes the body the link would load. It discards any unclaimed preparation for that destination. Expiry, a page change or a failed speculative GET leaves the next open free to load normally. A request that fails after the open claims it uses the shell's usual error handling. Use preparation only for same-origin reads and keep authorizing requests and validating writes on the server.

## The cache and Back

Turbo keeps a copy of each page it leaves and shows it on Back, and as a preview before a visit to the same page. The kit prepares that copy:

- **Overlays**: Menus, popovers and tooltips close as the page is left. A dialog comes back closed, and the page behind it can scroll again.
- **Requests**: Nothing comes back pending. A frame whose load failed comes back as it was shown, and doesn't load again.
- **Lists**: An infinite list comes back with every page loaded and its scroll position, and doesn't announce its pages again.
- **Forms**: A form with `draft: true` gets the person's changes back (see the [Forms guide](https://ui.lostcoords.com/forms#unsaved)).

Your own state is in the copy as it was. Mark what shouldn't come back with `data-turbo-temporary`, undo the rest in a `turbo:before-cache` listener, or keep a page out of the cache.

```erb
<%# A flash message Turbo leaves out of the copy it keeps for Back. %>
<%= tag.div notice, data: { turbo_temporary: true } if notice %>

<%# A page Back always loads again, never from the copy (the layout yields :head). %>
<% turbo_exempts_page_from_cache %>
```

## Lazy frames

`lc_lazy_frame` loads `src:` once it reaches the screen. Until then it shows skeleton lines and is `aria-busy`. If the request fails, it shows a message and a Try again button in place of Turbo's "Content missing". Without JavaScript it shows a link to `src:`.

On htmx, `LcLazyFrame`, `LcInfiniteScroll` and `LcModalFrame` do the same with htmx's own attributes. See [Frames on htmx](https://ui.lostcoords.com/htmx#frames).

```erb
<%# The frame loads activity_path once it reaches the screen. %>
<%= lc_lazy_frame "activity", src: activity_path %>

<%# app/views/activities/index.html.erb answers with a frame of the same id. %>
<%= turbo_frame_tag "activity" do %>
  <%= render @activities %>
<% end %>
```

A frame at `display: contents` has no box, so it never reaches the screen and never loads. The kit gives `lc_lazy_frame` `display: block`. A plain `turbo_frame_tag loading: :lazy` needs the same.

In an `lc_menu`, a lazy frame loads the menu's items as it first opens: its skeleton lines are shaped like items, and its answer is a frame of `lc_menu_option`s. A menu opened from the keyboard before they arrive gives focus to the first one that does.

## Infinite scroll

`lc_infinite_scroll` appends the next page's items as the reader reaches the end. One view answers every page. `next:` is the next page's URL, `nil` on the last page, or a Pagy object. Without JavaScript, "Load more" is a link to the next page.

```erb
<%# app/views/places/index.html.erb answers every page. %>
<%= lc_infinite_scroll "places", next: @pagy, items_attributes: { class: "grid gap-content" } do %>
  <%= render @places %>
<% end %>
```

The next page arrives in a frame the kit names for the list, so a controller asks `lc_infinite_scroll_page?("places")` rather than matching that name. The answer can be the whole page or only the list, plus any `<turbo-stream>` actions, which run once the items are in. An empty answer (`head :no_content`) ends the list.

```ruby
# app/controllers/places_controller.rb
def index
  @pagy, @places = pagy(Place.order(:name))
  render partial: "places/list" if lc_infinite_scroll_page?("places")
end
```

The address stays on the first page. Back to the list brings back every page loaded and the scroll position, from Turbo's cache; a reload starts again at the first page. A page refresh takes the new first page and keeps the pages loaded after it. Give each item an id, such as `dom_id(place)`, so an item that the new first page holds isn't shown twice.

## Polling

A `turbo-frame` with `data-lc-poll` reloads at that interval (`"15s"`, `"500ms"`, `"2m"`), all from one timer. It waits while the tab is hidden, the browser is offline, a modal dialog is open over it, or it holds an open dialog, an open popover or the field the person is typing in. When that ends, it reloads once.

```erb
<%= turbo_frame_tag "build", src: build_path, refresh: :morph, data: { lc_poll: "15s" } %>
<%= lc_lazy_frame "queue", src: queue_path, poll: "1m" %>
```

With `refresh: :morph` the reload morphs the frame, so what it holds keeps its focus and state. `data-lc-poll` can also sit on an element inside the frame, where the answer renders it: the frame polls while its content holds one, and stops once an answer leaves it out.

```erb
<%# The frame polls while its content holds data-lc-poll, and stops once the import has finished. %>
<%= turbo_frame_tag "import", src: import_path(@import), refresh: :morph do %>
  <%= tag.p @import.status, data: { lc_poll: ("5s" unless @import.finished?) } %>
<% end %>
```

An answer that redirected to a page without the frame (a sign-in, or the record the frame showed is done) becomes a visit to that page. Any other answer without the frame counts as a failure, and the frame keeps what it showed, unless the marker also has `data-lc-poll-visit`: then any answer without the frame becomes a visit to it, as Turbo's own `turbo:frame-missing` does. A reload still in flight when its marker leaves the page, because the frame is removed or an answer takes the marker out, is aborted.

```erb
<%# An answer without the frame, a redirect or not, becomes a visit to it: the import's page once it has finished. %>
<%= turbo_frame_tag "import", src: import_path(@import), data: { lc_poll: "5s", lc_poll_visit: "" } %>
```

A failed reload raises no toast; each failure in a row doubles the wait, up to 16 times the interval, and an answer resets it. An answer that redirected to a page without the frame (a sign-in, a record that is gone) becomes a visit to that page. For changes that other people make, a broadcast refresh from your models reaches every open page at once and needs no timer.

## View transitions

With `lc_view_transition_meta_tag` in the `<head>` of both pages, an element with `data-lc-transition-name` moves into the element with the same name on the next page. A visit with nothing named on screen swaps the page plainly, since a transition holds `turbo:load` until it ends; `crossfade: true` crossfades every visit instead. Under reduced motion no transition runs.

```erb
<%# On the list: %>
<%= link_to project_path(project) do %>
  <h3 data-lc-transition-name="project-<%= project.id %>"><%= project.name %></h3>
<% end %>

<%# On the project's page, the same name: %>
<h1 data-lc-transition-name="project-<%= @project.id %>"><%= @project.name %></h1>
```

The kit sets the CSS `view-transition-name` only while Turbo captures a page, only on an element on screen and wholly inside any scroller that holds it, and only on the first element with each name. It removes the names when the visit ends. Two elements with one name would cancel the transition, and a named element off screen would fly in from outside the window. With `data-lc-transition-pressed-only`, an element is named on the page left only when the reader pressed it: of fifty results named alike, the one opened grows into the page.

A transition draws the page from pictures, so an element that stays through the visit, such as a map that is `data-turbo-permanent`, would freeze and take no clicks for its length. Give it an id and `data-lc-transition-live`: when the page Turbo renders holds an element of that id, the live page shows under the named elements while the old page's picture goes at once, and the map keeps working.

A snap sheet over that map can change its content while keeping its surface visible. Render `lc_snap_sheet` with the same id on both pages and leave the sheet and its contents unnamed for view transitions. The map stays permanent, and the kit uses the outgoing sheet's height to start the incoming sheet. It only slides when the height changes. Fading both sheet snapshots to transparent at the same time exposes the map for a frame.

```erb
<%# Put the view transition tag in the layout's head. %>
<%= lc_view_transition_meta_tag crossfade: true %>

<%# Use :peek for results or :half for a place. %>
<div id="places-map" data-turbo-permanent data-lc-transition-live></div>
<%= lc_snap_sheet id: "places-sheet", until: :lg, snap: rest,
  handle_attributes: { aria: { label: "Resize the sheet" } } do |sheet| %>
  <%= sheet.body class: "p-inset" do %>
    <%= lc_heading heading, level: 1, size: :heading %>
    <%= yield %>
  <% end %>
<% end %>
```

## lang and dir

Turbo writes the new page's `lang` and `dir` on `<html>` on every render. Chromium restyles the whole page for each of those writes, even when the value doesn't change. `import "lostcoords/ui"` skips a write of the value the element already has; a real change goes through. You need no code for this. If your app has its own guard for it, delete it.

## Preloads under a CSP nonce

An app with a Content Security Policy can give each response its own script nonce. Turbo visits keep one document, so the browser keeps the first response's policy. Turbo runs a new page's `<body>` scripts again on each visit with the new page's nonce, which that policy refuses. So the kit renders no script in `<body>`: `lc_controller_preload_tags` renders its module list as data in a `<template>`.

```ruby
# config/initializers/content_security_policy.rb
Rails.application.configure do
  config.content_security_policy do |policy|
    policy.script_src :self
  end
  config.content_security_policy_nonce_generator = ->(request) { SecureRandom.base64(16) }
  config.content_security_policy_nonce_directives = %w[script-src]
end
```

`lc_module_preload_tags` renders one script in `<head>` with the request's nonce, as `javascript_inline_importmap_tag` does. `csp_meta_tag` gives Turbo the nonce for the scripts it adds. After each visit, `import "lostcoords/ui"` adds the new page's preloads. The [Performance guide](https://ui.lostcoords.com/performance#modules) explains why the preloads matter.

Online: https://ui.lostcoords.com/turbo
