# Fast pages

What makes your app's pages feel fast, in the order a person notices it: a tap, the next page, the first load, then a page that stays still. Each part names what the kit does for it and the check that proves it. The example measurements come from one Rails app using the kit, with a 4× CPU slowdown. Its main thread blocking time at load fell from 291 to 57 ms. What the kit's own components cost is in the [Performance guide](https://ui.lostcoords.com/performance).

## A tap answers at once

A press should change something on the screen within 100 ms, even when the work it starts takes longer. Change what was pressed first, then give the browser a moment to draw it, then do the rest. A handler that filters a long list before it returns leaves the button looking unpressed until it ends.

```javascript
// Paint the feedback first, then let the browser draw it before the slow part runs.
// Safari has no scheduler.yield, so a task of its own stands in.
const nextTask = () =>
  globalThis.scheduler?.yield ? scheduler.yield() : new Promise((done) => setTimeout(done))

async function filter(button) {
  button.setAttribute("aria-pressed", "true")
  await nextTask()
  showMatching(button.value)
}
```

For a change the server has to save, decide whether the page changes at once or waits for the answer (the [Requests guide](https://ui.lostcoords.com/requests#at-once-or-wait) has the rule). At once suits a small change the server almost never refuses and that the person can see undone: a star, archive, a switch. `lc_form_with optimistic:` changes the page as the form submits and puts it back if the request fails. Wait for anything the server checks, a payment, a change other people see, or a create whose record the next screen needs.

While it waits, the link, form or frame has `data-lc-pending`, which the `lc-pending:` and `in-lc-pending:` variants style. A spinner that appears for 50 ms is a flash, not feedback: show it only after a short delay, and once shown keep it long enough to read.

```erb
<%# "Posting…" shows only when the answer takes over 150 ms, and once shown stays 400 ms after it. %>
<%= lc_form_with model: @comment do |form| %>
  <%= form.field :body, as: :text_area %>
  <%= form.submit "Post" %>
  <%= lc_text "Posting…", size: :small, tone: :muted, aria: { hidden: true },
        class: "opacity-0 transition-opacity duration-0 delay-400 in-lc-pending:opacity-100 in-lc-pending:delay-150" %>
<% end %>
```

For a [remote dialog](https://ui.lostcoords.com/components/dialog), measure two intervals from activation. Check when the named shell and Close control first appear, against the same 100 ms feedback target. Then check when the body is usable, for example when its first field accepts input. The `lc-remote-dialog:load` event reports the time to install the body, decoded HTML bytes and `Server-Timing` when the server sends it. In CI, hold the response, check that the shell has opened, then release it and check the field and header position. Use page work budgets to catch layout and style regressions.

An answer within 150 ms shows nothing; a slower one shows "Posting…" until 400 ms after it arrives. When a request fails, the toast region keeps the screen as it was and offers Retry, and the `Idempotency-Key` the kit sends lets your server save a retried create once.

Check the action with `assertWork` to catch forced layouts.

## The next page is on its way

- **Prefetch on hover**: Turbo 8 fetches a link's page once the pointer has rested on it for 100 ms, at low priority, and uses that answer if the link is clicked within 10 seconds. A touch screen has no hover. Mark a link with `data-turbo-prefetch="false"` when its GET does something, such as counting a view.
- **Dialogs**: `lc_modal_frame` starts loading a link's dialog as the press starts, which gives it the length of a tap as a head start, on touch screens too.
- **Refreshes that morph**: With `turbo_refresh_method_tag :morph`, a redirect back to the same page changes only what differs and keeps open panels open, and `turbo_refresh_scroll_tag :preserve` keeps the scroll position. See the [Turbo guide](https://ui.lostcoords.com/turbo#morphs).
- **Back**: After a Turbo visit, Back shows Turbo's copy of the page at once, unless the page has `<meta name="turbo-cache-control" content="no-cache">`. Back across a full page load uses the browser's back-forward cache (bfcache), which shows the page as it was left. An `unload` listener keeps a page out of Firefox's bfcache, and `Cache-Control: no-store` on the HTML has long kept pages out in every browser. Turbo itself listens for `pagehide`, which is safe; use it for your own code too.
- **Speculation rules**: Chromium's speculation rules prefetch or prerender a page for a full page load only. Turbo fetches the next page itself with `fetch()`, which doesn't use a speculated page, so for links Turbo handles they add a request the visit doesn't use. They help on links Turbo doesn't handle, such as links to another site or with `data-turbo="false"`.

Check: `assertPage` fails when Turbo's cache is off, an `unload` listener runs or the page sends `no-store`. In Chromium, the navigation entry's `notRestoredReasons` can explain a Back cache miss.

## The first load is light

The first paint waits for the HTML. Make the server's answer fast: cache fragments, load associations in the query that needs them, and read where the time goes in the `Server-Timing` header.

```ruby
# config/application.rb: each response's Server-Timing header shows its database, view and
# cache time in the browser's Network panel.
config.server_timing = true

# config/environments/test.rb: reading an association the query didn't load raises, so an
# N+1 fails a test.
config.active_record.strict_loading_by_default = true
```

Rails 8 runs Puma behind Thruster, which compresses responses with gzip. The default `production.rb` gives every file in `public/` a cache lifetime of a year, and Propshaft's digested names change when a file does. Thruster has no Early Hints option, so test that a 103 reaches the browser (`curl -v`) before you count on it. Rails' tag helpers send their hints while the layout renders, which is after your view has rendered: send early ones from a `before_action` with `request.send_early_hints`.

Render the first screen and load the rest when it is needed. The example app’s results page rendered 60 result cards, 490 KB of HTML and 2,946 elements. It now renders 20 and loads the rest in a lazy frame: the server answers in 53 ms instead of 106, and the page has 54% fewer elements. `lc_lazy_frame` and `lc_infinite_scroll` load as the reader nears them. A frame needs a box to load: a `turbo-frame { display: contents }` rule stops a lazy `turbo_frame_tag` from ever loading. `lc_lazy_frame` sets `display: block` on its frame, so it loads either way. A long list that stays on the page gets `content-visibility: auto` with a `contain-intrinsic-size` on each item, so the browser skips the items off screen ([Off-screen cards](https://ui.lostcoords.com/performance#restyles)).

```erb
<%# app/views/places/index.html.erb: 20 cards a page, read from the cache in one go, each
    rendered again only when its place changes. The next page loads as the reader nears the end. %>
<%= lc_infinite_scroll "places", next: @pagy do %>
  <%= render partial: "places/place", collection: @places, cached: true %>
<% end %>
```

Scripts: `lc_module_preload_tags` asks for every module `application.js` imports at once, without waiting for each preceding import. In the example app, Stimulus started about 300 ms sooner. A heavy library, such as a map, loads after the first paint with `after: :first_paint` ([Load modules at once](https://ui.lostcoords.com/performance#modules)).

Images: give each one its width and height (`lc_image` reads them from the asset, and CSS still sets the size), offer sizes with `srcset` and `sizes`, and AVIF or WebP. The largest image in the first screen is usually what the browser counts as the page's largest paint: give it `fetchpriority="high"` and never `loading="lazy"`. Every image below the first screen gets `loading="lazy"`.

```erb
<%# The largest image in the first screen: sized, offered in modern formats, fetched first. %>
<picture>
  <source type="image/avif" srcset="/images/harbour-800.avif 800w, /images/harbour-1600.avif 1600w" sizes="(min-width: 64rem) 50vw, 100vw">
  <%= image_tag "/images/harbour-1600.webp", alt: "The harbour at dawn", width: 1600, height: 900,
        srcset: { "/images/harbour-800.webp" => "800w", "/images/harbour-1600.webp" => "1600w" },
        sizes: "(min-width: 64rem) 50vw, 100vw", fetchpriority: "high" %>
</picture>

<%# Below the first screen: lazy, and still sized (lc_image reads the asset's width and height). %>
<%= lc_image "cafe-400.webp", alt: "Kohi Kobo", class: "w-48 h-auto", loading: "lazy" %>
```

Fonts: serve your own copy, cut to the characters you use, preload the one the first screen needs, and give the fallback the same size so the swap moves nothing. Before you blame fonts for a slow paint, block them and measure again: the example app’s first paint stayed at the same time with every font blocked. The browser was waiting for the stylesheet and the first layout.

```css
/* Your own copy of the font, cut to the characters the pages use. */
@font-face {
  font-family: "Body";
  src: url("/fonts/body-latin.woff2") format("woff2");
  font-display: swap;
  unicode-range: U+0000-00FF, U+2010-2027;
}

/* A system font stretched to the same size, so the swap moves no line. Take the numbers from
   the font's metrics (Capsize and fontaine compute them). */
@font-face {
  font-family: "Body fallback";
  src: local("Arial");
  size-adjust: 104%;
  ascent-override: 92%;
  descent-override: 24%;
}

body { font-family: "Body", "Body fallback", sans-serif; }
```

```erb
<%# In <head>, before the stylesheet: Rails adds crossorigin to a font's preload. %>
<%= preload_link_tag "/fonts/body-latin.woff2" %>
```

Check: `assertPage` fails on HTML bytes, elements or controllers over the page's budget, a task of 50 ms or more as it loads, and a lazy largest image or one without high priority. The kit's module preload spec fails when a page waits on a module it didn't ask for at once.

## It stays still and smooth

- **Nothing moves**: Keep the layout shift score at 0: reserve the space of anything that arrives late, such as an image (its `width` and `height`), a lazy frame (a `min-height`) or a banner. A shift that follows a tap within half a second doesn't count, since the person caused it.
- **Animate transform and opacity**: They animate without laying out the page. A height, a width or a margin lays out the element and everything after it in every frame.
- **Selectors with a key**: A `:has()` on `html` or `body`, a rule like `.toolbar > *`, and Tailwind's `group-*` variants on a large container make the browser restyle the whole page when one element changes. Replacing a root `:has()` in the example reduced main thread blocking time by 19% and raised scrolling from 30 to 60 frames per second. `assert_lc_stylesheet` finds each one.
- **Reads before writes**: Read sizes and positions before you change the page; a read after a write lays the page out again. Follow the scroll with an `IntersectionObserver`, not by measuring in a scroll listener.
- **One listener for many rows**: A Stimulus controller on each of 60 cards is 60 sets of actions and observers, built again on every visit and Back. One listener on the document can serve all the cards. After sharing listeners for tooltips, copy buttons and collapsibles, the example app’s Back navigation went from 243 to 192 ms.
- **No write of the same value**: Chromium restyles the whole page when `lang` or `dir` is written, even to the value it has. Turbo writes `<html lang>` on every visit; the kit skips the write when the value is the same. Do the same in your own scripts.

Check: `assertPage` fails on a layout shift as the page loads and names what moved. It also runs `assertPageWork`, which fails when an added element restyles more than 10 elements or the page restyles while nothing animates.

## Check each page

Pick a route for each important page type and a task people repeat there. Use the [page budgets](https://ui.lostcoords.com/testing#budgets) to check each route's first load in CI. Replay the task in its own interaction test.

## Read the performance metrics

The first three below are [Core Web Vitals](https://web.dev/articles/vitals). Read their targets at the 75th percentile of real visits, separately for mobile and desktop.

- **LCP · Largest Contentful Paint.** When did the main content appear? Time to paint the largest visible image or text block.
- **INP · Interaction to Next Paint.** How quickly did it respond? A visit's slowest or nearly slowest tap, click or keypress to the next paint.
- **CLS · Cumulative Layout Shift.** Did it jump? A score for the biggest burst of unexpected movement, including shifts after load.
- **FCP · First Contentful Paint.** Time to the first text or image. A fast FCP and slow LCP can point to late main content.
- **TTFB · Time to First Byte.** Time to the first response byte. Check connections, redirects and server work.
- **TBT · Total Blocking Time.** Time spent past 50 ms per long task during a lab load. Find the tasks in a trace.

Get field data from real visits or the [Chrome UX Report](https://developer.chrome.com/docs/crux). In the lab, replay a slow load or interaction and inspect requests and main-thread work. The kit's 100 ms target is for visible feedback on one press.

Online: https://ui.lostcoords.com/fast-pages
