# Errors

What goes wrong between a person and your server, what your app answers, and what the kit does about it, each rule with its reason and its source. The kit keeps the screen and what was typed, says what happened once, and offers the one next step that can work. It never sends a write again by itself, and each failure has one documented path. Pending states, optimistic updates and Undo are in the [Requests guide](https://ui.lostcoords.com/requests).

## What to answer

- **422 with the form, for what the person can fix**: Render the form again with its errors and status 422. Turbo renders it, with what was typed; the kit leaves it alone ([Turbo](https://turbo.hotwired.dev/handbook/drive#form-submissions), [RFC 9110](https://www.rfc-editor.org/rfc/rfc9110#name-status-codes)). Redirect after a success with 303.
- **409 for a stale edit, and show what changed**: Use 409 when the record changed since the person opened it (an optimistic lock): render the form again with the other person's values and a line that says so. A 409 is the app's own answer, so Turbo renders it. The kit retries a 409 only when it says `Lc-Failure: processing`, which `saves_once` sends for a key whose first request is still running.
- **413 from the proxy is reported, never rendered**: The proxy answers before your app sees the request, with a page that isn't yours (kamal-proxy's default limit applies, [kamal-proxy](https://github.com/basecamp/kamal-proxy)). The kit keeps the form and says it is too large to send, without Retry, since the same body would be refused again. Check size in the browser first (`max_bytes:` on a file field).
- **429 with Retry-After, through lc_rate_limited**: Say how long to wait ([RFC 9110](https://www.rfc-editor.org/rfc/rfc9110#section-10.2.3)). The toast shows the time and offers Retry once it has passed; polled frames wait at least that long. The kit reads delay-seconds and HTTP dates, kept between 1 s and 10 min. The draft RateLimit headers are not read: their syntax is still changing.
- **503 for maintenance, with Retry-After**: kamal-proxy's paused service or a read-only release. With Retry-After the kit reports `unavailable`: the toast says how long and offers Retry then. Without it a 503 is a server failure, as any 5xx.
- **Sign-in: redirect, don't answer 401 or 403 to a page**: A frame or form whose answer redirects to the sign-in page becomes a visit to it. A 401 or 403 with no page of yours is reported as an expired session, with Reload.
- **5xx: let it be**: Don't catch a failure to render a friendly page into a form's answer. The kit keeps the screen and shows the server toast with Retry; the error page is for a visit.

Which the kit reports and which Turbo renders: an answer below 500 that is a page of yours (it holds the layout's toast region) is Turbo's. One that isn't (`public/422.html`, a proxy's 413 or 408, an empty body) is reported and the form or frame stays as it was; a visit's is Turbo's, since it has nothing typed. A 5xx, no answer and a timeout are always reported.

```ruby
class ApplicationController < ActionController::Base
  # An expired CSRF token answers a Turbo form with an empty 422 and Lc-Failure: session.
  include Lostcoords::Ui::RequestFailures
end

class ExpensesController < ApplicationController
  include Lostcoords::Ui::SavesOnce

  # lc_rate_limited sets Retry-After from the limit's window, answers a frame or a stream
  # with a bare 429 and a visit with this page.
  rate_limit to: 20, within: 1.minute, only: :create,
    with: -> { lc_rate_limited "errors/too_many_requests" }

  # A write sent twice under one Idempotency-Key is saved once.
  saves_once only: :create

  def create
    @expense = Current.group.expenses.new(expense_params)
    if @expense.save
      redirect_to @expense.group, status: :see_other
    else
      render :new, status: :unprocessable_entity   # the form again: Turbo renders it
    end
  end

  def update
    @expense = Current.group.expenses.find(params[:id])
    # A stale edit: the person edited a copy someone else has changed since.
    return render :conflict, status: :conflict if @expense.lock_version != params[:lock_version].to_i
    @expense.update!(expense_params)
    redirect_to @expense.group, status: :see_other
  end
end
```

## When a request fails

A form, frame or visit whose request ends in a 5xx, no answer, a timeout or an answer that isn't your page leaves the screen as it was, with what the person typed. The region (`lc_toast_region requests: true`, rendered once in the layout) shows one toast with Retry. Left to Turbo, a 5xx replaces the page with the server's error page, and a visit with no answer reloads it.

TypeScript:

htmx swaps an error answer into the page, and the kit reports only a failure that nothing swapped. To keep the screen and have the toast, give the form, or a page that holds many, `hx-status:5xx="swap:none"`; a 422 with the form's errors stays a swap. Retry sends the request again through `htmx.ajax`.

Before the toast, the form, the frame or `<html>` (for a visit) dispatches `lc-request:failed` with `{ kind, status, url, retry, retryAfter, attempts, form }`. `kind` is `"server"`, `"network"`, `"timeout"`, `"session"`, `"too_large"`, `"throttled"`, `"unavailable"` or `"page"` (a frame's answer without the frame, which the kit visits, with no toast; `preventDefault()` keeps the visit away). `status` is `null` when there was no answer, `retryAfter` is the seconds the server asked to wait, `attempts` the loads a read took (1, or 3 for a lazy frame or page that tried again by itself), and `form` is the form whose submission failed, or `null` for a frame or a visit. A form that has left the page can't dispatch the event, so the document does. Call `preventDefault()` to show the failure your own way.

```javascript
// The chat form shows its own message, with its own Retry, instead of the toast.
document.addEventListener("lc-request:failed", (event) => {
  const form = event.target.closest?.("#new_message")
  if (!form) return

  event.preventDefault()
  const notice = form.querySelector("[data-send-failed]")
  notice.hidden = false
  notice.querySelector("button").onclick = () => event.detail.retry()
})
```

A request your own script sends with `fetch` can fail the same way: `reportRequestFailure` dispatches the event from the element you name and shows the toast, with Retry when you pass a `retry` function. `showRevertedToast()`, from the same module, shows the toast an optimistic form shows when the server refuses a change it had already shown.

```javascript
import { reportRequestFailure } from "lostcoords/ui/helpers/requests"

// A map's markers load with fetch; a failure gets the kit's toast, whose Retry loads them again.
async function loadMarkers(map) {
  try {
    const response = await fetch(map.dataset.markersUrl)
    if (!response.ok) throw response
    map.showMarkers(await response.json())
  } catch (failure) {
    const status = failure instanceof Response ? failure.status : null
    const kind = status === 429 ? "throttled" : status ? "server" : "network"
    reportRequestFailure(map, { kind, status, url: map.dataset.markersUrl, retry: () => loadMarkers(map) })
  }
}
```

The kit's lazy frames, infinite scroll and `lc_search` show their own failure, so they raise no toast, and they dispatch the event all the same, for your telemetry: once, when they give up, never for a load that worked on a retry.

## Timeouts

Neither host has one, so the kit sets 40 sA request that hangs (a stalled mobile connection) leaves the form pending, with its button inert, until the browser gives up after minutes. After 40 s the kit cancels it and reports `kind: "timeout"` with Retry, under the same Idempotency-Key as the first attempt. The number sits above the proxy's: kamal-proxy answers at 30 s ([kamal-proxy](https://github.com/basecamp/kamal-proxy)), so a server that is only slow gets its own 504, and the client's timeout is for the request the server never answered. Say it is slow at 10 sAfter 10 s a link, form or frame carries `data-lc-slow`, which the `lc-slow:` variant styles. Ten seconds is the limit for keeping a person's attention ([NN/g](https://www.nngroup.com/articles/response-times-3-important-limits/)); on Rails, Turbo's progress bar covers the seconds before. Raise it where the work is long, and say none for uploads`data-lc-timeout="90s"` on a form, link or frame (or what holds it) sets the limit, and `"none"` removes it. A form that sends a file has none by default, because fetch can't tell a slow upload from a hung answer. Under htmx the kit cancels through the request's own abort; a timeout you set in `htmx.config` is htmx's, and reports the same kind. Raise the proxy's timeout first when you raise this one, and prefer a background job and a polled frame to a long request.

## Expired sessions

Answer 401, or Lc-Failure: sessionOn TypeScript, a 401 or a 403, or any answer with `Lc-Failure: session`, is reported as an expired session: the toast says so and offers Reload. Give the form `hx-status:4xx="swap:none"`, or htmx swaps your error page into it. On Rails, include RequestFailures in ApplicationControllerA tab left open overnight sends a form with an expired CSRF token, which Rails answers with a 422 that renders `public/422.html`. Turbo would show that page in place of the form and what was typed is gone. `Lostcoords::Ui::RequestFailures` answers a Turbo request with an empty 422 and `Lc-Failure: session`; the toast says the session expired and offers Reload. Without the concern the kit still recognises a 422, 401 or 403 whose page isn't yours, and keeps the form. Give long forms a draft`lc_form_with draft: true` keeps the values in the tab and puts them back after the reload. The toast says what comes back, and for a form without a draft it says what is lost: copy it first.

## Too many requests

On TypeScript, answer 429 or 503 with a `Retry-After` header and the toast says how long to wait. On Rails, `rate_limit` answers a bare 429 and no Retry-After by default ([Rails API](https://api.rubyonrails.org/classes/ActionController/RateLimiting/ClassMethods.html)). `with: :lc_rate_limited` sets Retry-After to the limit's window, answers a frame or a stream request with a bare 429 (which the page reports without losing the form), and a visit with the page you name or `public/429.html`. An app that renders its own page for the form keeps doing so.

## Offline and Retry

While the browser is offline, the region shows a toast that says changes can't be sent, and it goes when the connection comes back. A request that failed meanwhile shows its Retry then, once. Nothing is queued: the person decides whether to send again.

Retry sends the same request again. A form is submitted again with the button that sent it (htmx sends the request again from the same element), a frame reloads, and a visit runs again with the same action. An optimistic form first shows again the change it took back, so Retry sends what failed. `event.detail.retry()` does the same from your own handler. A form or a frame that left the page has nothing to send again: its toast has no Retry and goes when the form does.

## Save once

- **Every form write carries a key**: A request with no answer may still have been saved, and Retry (or Save pressed again) sends it again. So each form request that isn't a GET sends `Idempotency-Key: "…"`, a random UUID in the draft's quoted string form ([IETF draft](https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/)), and the form's next submission goes under the same key while nothing in it changed and the server hasn't answered below 500. `data-lc-idempotency="false"` sends none.
- **Keep the answer under the key**: On TypeScript, keep the first answer's status, headers and body under the key for 24 hours and send them again, with `Idempotent-Replayed: true`, for the same request; the same key with another body is a 422. A key whose first request is still running gets the 409 below.
- **On Rails, saves_once**: `include Lostcoords::Ui::SavesOnce` and `saves_once only: :create`. The first request claims the key and keeps its status, Location and body; the same request again is answered with those and `Idempotent-Replayed: true` ([Stripe](https://docs.stripe.com/api/idempotent_requests)); the same key with another request is a 422; receipts expire after 24 hours, Stripe's floor. A 5xx or an error gives the key back.
- **A key still running is a 409 the kit retries once**: A second request while the first runs gets 409 with `Retry-After: 1` and `Lc-Failure: processing`. The kit sends the form once more under the same key after that wait (on htmx, the answer is not swapped in). It is the only write the kit sends again by itself, because the draft allows it and nothing can have been saved twice.
- **Your own fetch uses the kit's key**: `idempotencyKeyFor(scope, body)` returns the header's value, and `idempotencyKeyDone(scope)` forgets it once the answer is below 500.

Rails:

```shell
bin/rails g lostcoords_ui:saves_once
bin/rails db:migrate

# Receipts expire after 24 hours; a job deletes them now and then.
Lostcoords::Ui::SavesOnce::Receipt.prune
```

TypeScript:

No TypeScript example for this yet.

```javascript
import { idempotencyKeyFor, idempotencyKeyDone } from "lostcoords/ui/helpers/requests"

// The same body goes under the same key until the server answers below 500.
async function pay(form) {
  const body = new FormData(form)
  const response = await fetch(form.action, {
    method: "POST",
    body,
    headers: { "Idempotency-Key": idempotencyKeyFor(form, body) },
  })
  if (response.status < 500) idempotencyKeyDone(form)
  return response
}
```

On Rails, without `saves_once`, keep the key on the record with a unique index and answer a key you have seen with the record it saved:

Rails:

```ruby
# db/migrate/20261211000000_add_idempotency_key_to_expenses.rb
add_column :expenses, :idempotency_key, :string
add_index :expenses, %i[group_id idempotency_key], unique: true

# app/controllers/expenses_controller.rb
def create
  key = request.headers["Idempotency-Key"].presence
  @expense = if key
    # The expense this key saved before, or a new one.
    @group.expenses.create_or_find_by(idempotency_key: key) { it.assign_attributes(expense_params) }
  else
    @group.expenses.create(expense_params)
  end

  if @expense.persisted?
    redirect_to @group, notice: "Expense added."
  else
    render :new, status: :unprocessable_entity
  end
end
```

TypeScript:

No TypeScript example for this yet.

## Streams

Rails:

- **A disconnect is flagged after 3 s**: Action Cable reconnects by itself ([ConnectionMonitor](https://github.com/rails/rails/blob/main/actioncable/app/javascript/action_cable/connection_monitor.js)), but nothing replays what was broadcast while it was down. While a stream source that was connected has been down for 3 s, `<html>` carries `data-lc-stream-disconnected`. The kit shows nothing by default: the offline toast covers the common case.
- **One refresh when every source is back**: The kit calls `Turbo.session.refresh()` once. A page with `turbo_refreshes_with method: :morph` keeps its scroll and focus ([Turbo](https://turbo.hotwired.dev/handbook/page_refreshes)). A page with an open dialog or a focused field waits for it to end.

```erb
<%# html[data-lc-stream-disconnected] is there while a stream source has been down for 3 s. %>
<%= lc_text "Live updates are paused. Reconnecting…", size: :small, tone: :muted,
      class: "hidden in-data-lc-stream-disconnected:block" %>
```

TypeScript:

htmx's SSE extension reconnects by itself, but nothing replays what was sent while it was down. Fetch the list again on each connection to catch up. The kit reads the extension's events as it reads Action Cable's source: once a stream has been down for 3 s, `html` carries `data-lc-stream-disconnected` until it connects again. The answer to the fetch is the list as the page renders it, with its `hx-get` and `hx-trigger`.

```tsx
// hx-sse reconnects by itself. Each connection fetches the list again, which catches up on what was missed.
<div id="stream" hx-sse:connect="/feed/stream"></div>
<ul id="feed" hx-get="/feed" hx-trigger="htmx:sse:after:connection from:#stream" hx-swap="outerMorph"></ul>
```

## Error pages

Rails:

- **public/*.html, in the app's look, when the page is static**: Copy the stylesheet and the brand into `public/404.html`, `422.html` and `500.html`. They load with no database and no session, which is what a 500 needs. They hold no toast region, so the kit treats an answer that is one of them as not the app's and keeps the form.
- **exceptions_app with a controller, to use the layout**: Route the exceptions to a controller that renders in the layout ([Rails guides](https://guides.rubyonrails.org/configuring.html#config-exceptions-app)). The page then holds the toast region, so a form that gets it is answered by the app and Turbo shows it. Right for a 404 that links around the app; keep the 500 static.
- **RFC 9457 for an API, not for a page**: An endpoint that answers JSON takes problem details ([RFC 9457](https://www.rfc-editor.org/rfc/rfc9457)). The kit's requests are HTML.

```ruby
# config/application.rb: the app's own pages, in the app's layout, for what Rails rescues.
config.exceptions_app = routes

# config/routes.rb
match "/404", to: "errors#show", via: :all, defaults: { status: 404 }
match "/422", to: "errors#show", via: :all, defaults: { status: 422 }
match "/500", to: "errors#show", via: :all, defaults: { status: 500 }

class ErrorsController < ApplicationController
  # The page renders in the layout, with lc_toast_region(requests: true): a form that
  # gets it is answered by the app, and Turbo shows it.
  def show = render "errors/#{params[:status]}", status: params[:status].to_i
end
```

TypeScript:

- **public/*.html, in the app's look, when the page is static**: Copy the stylesheet and the brand into `404.html` and `500.html`. They load with no database and no session, which is what a 500 needs. They hold no toast region, so the kit treats an answer that is one of them as not the app's and keeps the form.
- **An error page in the layout**: Render it in the layout, with `<LcToastRegion requests />`. Right for a 404 that links around the app; keep the 500 static.
- **A 5xx to a request**: When the layout holds the toast region, htmx doesn't swap a 5xx answer. The person sees the failure toast with Retry, and the form keeps its values, with no `hx-status:5xx` on it. A 4xx is swapped, so a 422 shows its errors.
- **RFC 9457 for an API, not for a page**: An endpoint that answers JSON takes problem details. The kit's requests are HTML.

```tsx
// app/errors.tsx: the page is rendered in the layout, which holds <LcToastRegion requests />
export function notFound() {
  const page = <Layout><ErrorPage status={404} /></Layout>
  return new Response(String(page), { status: 404, headers: { "Content-Type": "text/html; charset=utf-8" } })
}
```

## Telemetry

`lc-request:failed` is the one place an app hears about a failed request, including lazy frames, infinite scroll and `lc_search`. Forward it to your error tracker or analytics: the kind, the status and the path, never form values or the query string. Live validation and background prefetches stay silent, since nobody waits on them.

```javascript
// Every request failure the kit reports, without form values: kind, status and the path.
// A read the kit tried again reports once, when it gave up, with attempts: 3.
document.addEventListener("lc-request:failed", ({ detail }) => {
  const { kind, status, url, attempts } = detail
  errorTracker.capture("request_failed", {
    kind,
    status,
    path: url ? new URL(url, location.href).pathname : null,
    attempts,
    online: navigator.onLine,
  })
})
```

## What the kit doesn't do

No automatic retry of a writeA write that was sent may have been saved, and the person decides. Retry stays their choice ([TanStack mutations retry 0](https://tanstack.com/query/latest/docs/framework/react/guides/mutations)), under the same key. The one exception is the 409 that says it is still processing. Reads retry, with jitterA lazy frame or an infinite scroll page that failed with no answer, a 5xx or a timeout tries twice more, after a wait drawn between nothing and 1 s, then 2 s: full jitter, so pages that failed together don't come back together ([AWS](https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/), [AWS Builders' Library](https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/)). `lc_search` tries once more. A 4xx doesn't retry. Polling's backoff takes jitter too, and any of them loads again when the browser comes back online. No client circuit breakerOne browser sends a few requests, and the person is the breaker. The server's `rate_limit` and the proxy shed the load. No revalidation on focusA Turbo page has nothing cached to revalidate, and polling and streams already keep a page fresh.

## Compared with other libraries

| Behaviour | The kit | SWR | TanStack Query | htmx |
| --- | --- | --- | --- | --- |
| Reads retry | Twice, full jitter | Backoff, on by default ([docs](https://swr.vercel.app/docs/error-handling)) | 3, backoff ([docs](https://tanstack.com/query/latest/docs/framework/react/guides/query-retries)) | No |
| Writes retry | Never, except a 409 still processing | No | 0 | No |
| Slow state, timeout | 10 s, 40 s | 3 s slow, no timeout | No timeout | Set by `timeout` ([events](https://htmx.org/events/)) |
| Retry-After | Read, shown | No | No | No |
| Idempotency key | Sent and kept | No | No | No |
| Refetch on reconnect | Reads and streams | Yes | Yes | No |

## Sources

Read for this guide in December 2026. Where the kit's number is not in a source (10 s, 40 s, the three tries) the line says it is the kit's choice inside what the sources give.

- [IETF, The Idempotency-Key HTTP header field (draft)](https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/)
- [Stripe, Idempotent requests](https://docs.stripe.com/api/idempotent_requests)
- [RFC 9110, Retry-After](https://www.rfc-editor.org/rfc/rfc9110#section-10.2.3)
- [RFC 9110, Status codes](https://www.rfc-editor.org/rfc/rfc9110#name-status-codes)
- [RFC 9457, Problem details for HTTP APIs](https://www.rfc-editor.org/rfc/rfc9457)
- [AWS, Exponential backoff and jitter](https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/)
- [AWS Builders' Library, Timeouts, retries and backoff with jitter](https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/)
- [NN/g, Response-time limits](https://www.nngroup.com/articles/response-times-3-important-limits/)
- [kamal-proxy](https://github.com/basecamp/kamal-proxy)
- [Rails API, ActionController::RateLimiting](https://api.rubyonrails.org/classes/ActionController/RateLimiting/ClassMethods.html)
- [Rails guides, config.exceptions_app](https://guides.rubyonrails.org/configuring.html#config-exceptions-app)
- [Turbo handbook, Form submissions](https://turbo.hotwired.dev/handbook/drive#form-submissions)
- [Turbo handbook, Page refreshes](https://turbo.hotwired.dev/handbook/page_refreshes)
- [Action Cable, ConnectionMonitor](https://github.com/rails/rails/blob/main/actioncable/app/javascript/action_cable/connection_monitor.js)
- [SWR, Error handling](https://swr.vercel.app/docs/error-handling)
- [TanStack Query, Query retries](https://tanstack.com/query/latest/docs/framework/react/guides/query-retries)
- [TanStack Query, Mutations](https://tanstack.com/query/latest/docs/framework/react/guides/mutations)
- [htmx, Events](https://htmx.org/events/)

Online: https://ui.lostcoords.com/errors
