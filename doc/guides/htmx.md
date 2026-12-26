# TypeScript and htmx

What the kit does on a page that htmx drives: the same toasts, pending buttons, failure messages and confirmations as on Rails with Turbo, with htmx's own triggers for the rest.

## Install

The [installation guide](https://ui.lostcoords.com/installation#typescript) sets up the packages and the stylesheet. The host is one browser script. It needs htmx 4.0.2 or later on the page first, and a build with code splitting, because the host loads each controller and behaviour the first time its markup is on the page.

```javascript
// app/client.ts
import "htmx.org"
import "@lostcoords/ui/hosts/htmx"
```

```shell
bun build app/client.ts --splitting --outdir public/assets
```

An app that sets `htmx.config.extensions` lists `lc` there. The host warns in the console when it is missing, because a morph then keeps less than the kit asks it to keep.

```javascript
import "htmx.org"
import "@lostcoords/ui/hosts/htmx"

// An app that sets htmx.config.extensions lists the host's extension there, so a morph keeps what the kit keeps.
htmx.config.extensions = "lc"
```

Render `<LcToastRegion id="lc-toasts" requests />` once in the layout. Every toast and failure message below shows in it, and a page without one logs a warning and shows nothing.

## Four ways to toast

A toast takes a `message` (text, never HTML), a `tone` (`default`, `primary`, `success`, `warning` or `destructive`) and an optional `timeout` in milliseconds. Pick the way by where the toast starts.

### From a script

Dispatch `lc:toast` on the document. Leave out a `target` key in the detail, because htmx reads that key as the element to fire on.

```javascript
document.dispatchEvent(
  new CustomEvent("lc:toast", { detail: { message: "Copied the link", tone: "success" } }),
)
```

### From a response header

A server answers with `HX-Trigger` and htmx fires the event when the response arrives. This is the one to use when a request saved something and swaps nothing else.

```text
HX-Trigger: {"lc:toast": {"message": "Saved", "tone": "success", "timeout": 4000}}
```

```tsx
import { toastEvent } from "@lostcoords/ui/jsx"

// In a handler: htmx fires lc:toast on the page when the response arrives.
response.headers.set("HX-Trigger", JSON.stringify({ "lc:toast": toastEvent({ message: "Saved", tone: "success" }) }))
```

### Beside the swap

`toastOob` wraps a `<LcToast>` in an out-of-band swap into the layout's region, so a response can swap its main fragment and toast in one answer. The toast is the server's markup, so its text can carry what a message can't, such as an action button.

```tsx
import { LcToast, toastOob } from "@lostcoords/ui/jsx"

// Beside the response's main fragment: htmx moves the toast into the layout's region.
<>
  <LcCard>Saved</LcCard>
  {toastOob(<LcToast tone="success">Saved</LcToast>)}
</>
```

### The detail, checked

`toastEvent` builds the detail and throws on a blank message, an unknown tone or a negative timeout, so a typo fails in your handler and not silently in the browser.

```tsx
import { toastEvent } from "@lostcoords/ui/jsx"

toastEvent({ message: "Saved", tone: "success", timeout: 4000 })
// { message: "Saved", tone: "success", timeout: 4000 }

toastEvent({ message: "Saved", tone: "loud" })
// TypeError: tone: loud is not one of default, primary, success, warning, destructive
```

## Announcing

A change that swaps quietly, such as a count that went from 12 results to 3, needs saying to a screen reader. `lc:announce` takes a `message` and a `politeness` (`polite` by default, or `assertive`) and speaks through two hidden live regions of the kit's. The same message twice is read twice.

```javascript
document.dispatchEvent(
  new CustomEvent("lc:announce", { detail: { message: "3 results", politeness: "polite" } }),
)
```

```text
HX-Trigger: {"lc:announce": {"message": "3 results"}}
```

## Pending

The element that sent a request carries `data-lc-pending` from the moment htmx starts it until it settles, whether it succeeded, failed or was aborted. A button keeps its look and shows a spinner over its content, and a second press sends nothing. A form, link or any other element is styled with the `lc-pending:` Tailwind variant. You write nothing for it.

```tsx
<LcButton hx-post="/deck/keep" hx-target="#deck">Keep</LcButton>
<form hx-post="/projects" hx-target="#list">
  <LcInput name="name" />
  <LcButton type="submit">Create project</LcButton>
</form>
```

Two requests from one element count together: the mark comes off when the last settles. A control you render as already busy is `<LcButton busy>`.

## A failed request

When a request ends with an answer of 400 or more, or with no answer (the network, a timeout), the layout's region shows a failure toast in the reader's language: too large for 413, a signed-out session for 401 and 403, too many requests for 429, unavailable for a 503 with `Retry-After`, and a plain server message for the rest. htmx swaps a 4xx answer into the page, and the kit does not swap a 5xx while the layout has the region (an element's `hx-status:5xx` or the server's `HX-Reswap` can say otherwise), so the toast shows only when nothing was swapped. A form that answers 422 with its errors shows its errors and no toast.

The toast has Retry, which sends the request again from the same element. A form's write carries an `Idempotency-Key`, and a second submit while the first runs is dropped. A request that hangs ends after 40 s, as a timeout, unless `data-lc-timeout` says otherwise. The [Errors guide](https://ui.lostcoords.com/errors) has what a server answers by status.

## View transitions

With `<LcViewTransitionMetaTag>` in the `<head>`, a boosted visit or `host.visit` swaps the page under a view transition. An element with `data-lc-transition-name` moves into the one of the same name on the next page. A visit with nothing named on screen swaps the page plainly; `crossfade` crossfades every visit. The kit sets `ctx.transition` for the swap, so you need no `htmx.config.transitions`. The rules for what gets a name are in the [Turbo guide](https://ui.lostcoords.com/turbo#view-transitions).

```tsx
import { LcViewTransitionMetaTag } from "@lostcoords/ui/jsx"

// In the layout's <head>, and the same name on both pages:
<LcViewTransitionMetaTag />
<h3 data-lc-transition-name={`project-${project.id}`}>{project.name}</h3>
```

## Confirming

`hx-confirm` asks through the kit's dialog. The dialog takes its description, tone and phrase to type from the same `data-turbo-confirm-*` attributes as on Rails, and a button with a short label becomes the accept button. A destructive button gets a destructive dialog. An `hx-confirm` that starts with `js:` is htmx's own and the kit leaves it alone.

```tsx
<LcButton
  tone="destructive"
  hx-delete="/projects/7"
  hx-confirm="Delete this project?"
  data-turbo-confirm-description="Its notes go with it."
  data-turbo-confirm-accept="Delete"
>
  Delete project
</LcButton>
```

Render `<LcConfirmDialog />` once in the layout.

## Upload progress

A request that carries a file is sent by the kit's own sender, which fetch can't match: it reports progress. The form carries `data-lc-uploading` until the answer comes, a bar draws along its bottom edge, and a screen reader hears the start, each quarter and the end.

```tsx
<form hx-post="/avatars" hx-encoding="multipart/form-data">
  <LcFileDrop name="avatar" title="Drop a photo or choose one" />
  <LcButton type="submit">Save</LcButton>
</form>
```

## Keeping an element

A boosted visit swaps the body. The kit's own elements that must outlast one (the confirm dialog, a toast held for the next page and the announcer's live regions) carry `hx-preserve`, so they stay the same elements. Do the same for anything of yours that holds state a swap shouldn't reset. It needs an `id`, and htmx keeps the element as it is.

```tsx
<LcCollapsible id="filters" hx-preserve title="Filters">…</LcCollapsible>
```

A morph swap (an `hx-swap` that ends in `Morph`) leaves alone the attributes and elements a component says it holds itself.

## Frames

htmx has no frames, so the kit's are elements with htmx's own attributes: `hx-get` and `hx-trigger="revealed"`. The page works with htmx alone. The kit adds what a Turbo frame has: `aria-busy` while it loads, a message with Try Again when it fails, and two retries by itself after a 5xx or no answer. A 4xx is never retried, and no answer of 400 or more is swapped in.

### Lazy frame

`LcLazyFrame` loads `src` as it reaches the screen. The answer is the frame's content, with no frame around it.

```tsx
<LcLazyFrame id="activity" src="/activity" />

// Your route for /activity answers with what goes inside the frame:
<ActivityList />
```

### Polling

`poll` reloads the frame, and the kit's poller does the waiting: not while the tab is hidden, the browser is offline, a modal dialog is open or someone is typing in the frame. A failure backs off up to 16 times the interval and honours `Retry-After`. An answer the server redirected (the record is done, a sign-in) isn't swapped in: the page goes to where it redirected, as Turbo's frame-missing does. `data-lc-poll-visit` is Turbo's, since an htmx frame's answer is only its content, and a header such as `HX-Redirect` is htmx's own.

```tsx
<LcLazyFrame id="build" src="/build" poll="15s" />
```

### Infinite scroll

`LcInfiniteScroll` adds each page's items to the list as its link is revealed. The answer is the same list with the same `id`, a page on, and `next` is `null` on the last page. A 204 ends the list too. The status region says how many items arrived, and the list dispatches `lc-infinite-scroll:load`. `start="manual"` waits for a press.

```tsx
// One view answers every page: the same list, a page on.
const Places = ({ page }: { page: number }) => (
  <LcInfiniteScroll id="places" next={page < last ? `/places?page=${page + 1}` : null}>
    {placesOn(page).map((place) => <li id={`place-${place.id}`}>{place.name}</li>)}
  </LcInfiniteScroll>
)
```

### Modal frame

A link with `hx-target="#modal"` swaps a dialog into `LcModalFrame`, and the dialog opens as it arrives. When it closes it plays its exit and the frame empties, so the same link loads it again. Load htmx's `hx-preload` extension and add `hx-preload` to the link to start its request on press, which the Turbo host does itself. A swap that empties the frame closes an open dialog through its exit first.

```tsx
// In the layout, once
<LcModalFrame />

<a href="/settings" hx-get="/settings" hx-target="#modal">Settings</a>

// The route at /settings answers with the dialog, open
<LcDialog id="settings" title="Settings" trigger={false} open>…</LcDialog>
```

To open the dialog while its body loads, put `LcModalFrame remoteDialog` inside it and use an ordinary link with `data-lc-remote-dialog` naming the dialog. The GET sends the body's id as `HX-Target`. Return a div with that id around the content. Links and forms in the loaded body can use htmx as usual. See the [dialog examples](https://ui.lostcoords.com/components/dialog).

Import `prepareRemoteDialog` and `invalidateRemoteDialog` from `@lostcoords/ui/helpers/remote_dialog` to prepare the same body before opening. The [Add expense example](https://ui.lostcoords.com/turbo#prepare-remote-dialog) shows the intent signals and when to invalidate. htmx sends the same `HX-Target` and expects the same response as a normal open.

### Other triggers

A search that waits for the typing to stop needs no kit code: `delay:` debounces it.

```tsx
<LcInput name="q" type="search" hx-get="/search" hx-trigger="input changed delay:300ms" hx-target="#results" />
```

## Checking your views

`bunx lc-check` reads the `.tsx` files of an app and holds them to the rules `assert_lc_views` holds ERB to: a kit class written by hand, a look class in `class`, `data-controller="lc-*"` written by hand, an image without alt, a control without a label and an icon-only `<LcIconButton>` without `label`. It prints one line per finding and exits 1 when one fails. A rule an app breaks on purpose goes in `lc-check.config.ts`, with the reason.

```shell
bunx lc-check
```

```tsx
// lc-check.config.ts
export default {
  allow: { "views:app/views/map.tsx:kit_class": "the map's marker is drawn by hand" },
}
```

`checkViews({ root })` does the same from a test, and it needs Bun (`oxc-parser` comes with the package). The [Checks and testing guide](https://ui.lostcoords.com/testing) covers the Ruby checks.

Online: https://ui.lostcoords.com/htmx
