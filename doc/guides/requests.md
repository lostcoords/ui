# Requests

Turbo sends your links, forms and frames to the server. `import "lostcoords/ui"` follows each of those requests through listeners on the document. It marks what is waiting, keeps the screen when a request fails, and offers Retry. This guide shows what to render, and what to decide for each action.

## Set up

Render the toast region once in the layout with `requests: true`. The id lets a Turbo Stream add a toast to it.

```erb
<%# app/views/layouts/application.html.erb, before </body> %>
<%= lc_toast_region id: "toasts", requests: true %>
<%= lc_confirm_dialog %>
```

Without `requests: true`, the kit still marks pending requests, and Turbo handles failures as it does without the kit.

## While a request runs

The link, form or Turbo frame whose request is in flight has `data-lc-pending`. Style it with the `lc-pending:` variant, or an element inside it with `in-lc-pending:`. Turbo also marks forms and frames `aria-busy`, but it marks no link.

```erb
<%= link_to "Next week", schedule_path(week: @week.next), class: "lc-pending:opacity-60" %>

<%= lc_form_with model: @comment do |form| %>
  <%= form.field :body, as: :text_area %>
  <%= form.submit "Post" %>
  <%= lc_text "Posting…", size: :small, tone: :muted, class: "invisible in-lc-pending:visible", aria: { hidden: true } %>
<% end %>
```

Turbo disables the button that sent a form, and a disabled button loses the keyboard focus. The kit keeps that button enabled and `aria-disabled` instead, so focus stays on it and a second press does nothing. A prefetch on hover marks nothing.

## When a request fails

A form, frame or visit whose request ends in a 5xx, or gets no answer, leaves the screen as it was, with what the person typed. The region shows one toast with Retry. Left to Turbo, a 5xx replaces the page with the server's error page, and a visit with no answer reloads it.

A 4xx is your app's answer, such as a 422 form with errors, and Turbo renders it. The kit's lazy and polled frames show their own error, so they raise no toast.

A 429 from a form or a frame with no page of its own, as `head :too_many_requests` or Rails' `rate_limit` answers, would show nothing. The region shows a toast that says to wait, without Retry, since sending again at once would be refused again. A 429 that renders a page, such as the form with a message, is your answer, and Turbo renders it. A visit's 429 is Turbo's.

A Turbo frame whose answer doesn't contain the frame would show "Content missing". The kit visits the page instead when a redirect led there (a sign-in page once the session has ended) or when it is what the frame's own load found (the 404 of a record deleted meanwhile). The frame dispatches `lc-request:failed` with `kind: "page"` first, and `preventDefault()` keeps the visit away for your own handling; it shows no toast. A page that isn't a 2xx loads in full, under its own content security policy. Any other answer to a form without its frame keeps the frame as it was and shows the server toast.

Before the toast, the form, the frame or `<html>` (for a visit) dispatches `lc-request:failed` with `{ kind, status, url, retry, form }`. `kind` is `"server"`, `"network"`, `"throttled"` (a 429) or `"page"` (a frame's answer without the frame, which the kit visits), and `status` is `null` when there was no answer. `form` is the form whose submission failed, or `null` for a frame or a visit. A form that has left the page can't dispatch the event, so the document does, and `form` still tells your forms apart. Call `preventDefault()` to show the failure your own way.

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

A request your own script sends with `fetch` can fail the same way: `reportRequestFailure` dispatches the event from the element you name and shows the toast, with Retry when you pass a `retry` function. `showRevertedToast()`, from the same module, shows the toast an optimistic form shows when the server refuses a change it had already shown: use it when your own script puts a change back.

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

## Offline

While the browser is offline, the region shows a toast that says changes can't be sent. It goes when the connection comes back. A request that failed meanwhile shows its Retry then, once. Nothing is queued: the person decides whether to send again.

## Retry

Retry sends the same request again. A form is submitted again with the button that sent it, a frame reloads, and a visit runs again with the same action. An optimistic form first shows again the change it took back as the request failed, so Retry sends what failed. `event.detail.retry()` does the same from your own handler.

A form or a frame that left the page while its request ran has nothing to send again: a review card's grade form, say, already replaced by the next card. Its toast still says the request failed, without Retry, and `event.detail.retry` is `null`. A toast whose form or frame leaves the page later, while it shows, goes with it.

## Save once

A request with no answer may still have reached the server and been saved. Retry then sends it again, and so does a person who presses Save a second time. Sending again is harmless for an update that sets values or for a delete, but it would save a create, a payment or a counted vote twice.

So every Turbo form submission that isn't a GET sends an `Idempotency-Key` header, a random UUID. After no answer or a 5xx, the form's next submission goes under the same key while nothing in the form has changed, whether it comes from Retry or from Save pressed again. The kit compares the form's fields, not the raw request body: the CSRF token, which Rails masks afresh on each render, is left out, and a file counts by its name, size and date. Once the server answers below 500, or the person changes the form, the next submission is a new write with a new key. `data-lc-idempotency="false"` on a form sends no key.

The key only helps if the server honours it. Keep it on the record with a unique index, and answer a key you have seen with the record it saved. `create_or_find_by` creates the record, or finds the one a first request saved, even while both run.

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

For many actions, keep the keys in a table of their own with the answer each one got, and replay that answer. Without either, Retry after a lost answer may save a create twice, so honour the key in each action where that matters. A form sent without JavaScript has no key, but it has no Retry either.

## Update at once, or wait

`lc_form_with optimistic:` changes the page as the form submits and puts it back if the request fails (see the [Forms guide](https://ui.lostcoords.com/forms#optimistic)). Choose it for each action:

- **At once**: A small change that the server almost never refuses and that the person can see undone: a star, archive, a switch, done on a task. Going back is clear, and the toast says the change wasn't saved.
- **Wait**: Anything the server checks: a form with validations, a payment, a change other people see at once, or a create whose new record the next screen needs. Show it pending, then render the answer.
- **Undo**: A delete or another change that is hard to reverse by hand: do it, then offer Undo. The person doesn't have to confirm first.

## Undo

`lc_toast undo:` adds an Undo button that posts to a path through Turbo (`undo_method:` picks another verb, and `undo_params:` what it sends, such as `{ ids: [3, 4] }` for a bulk action). The toast stays for 10 seconds, pauses while the pointer or focus is on it, and closes only by its own buttons. Screen readers hear the message and "Undo is available."

```erb
<%# app/views/expenses/destroy.turbo_stream.erb %>
<%= turbo_stream.remove @expense %>
<%= turbo_stream.append "toasts" do %>
  <%= lc_toast "Expense deleted.", tone: :success, undo: expense_restoration_path(@expense) %>
<% end %>
```

Undo needs the record to still be there, so mark it deleted rather than deleting it, and remove it for good later.

```ruby
# config/routes.rb
resources :expenses do
  resource :restoration, only: :create, module: :expenses
end

class ExpensesController < ApplicationController
  def destroy
    @expense = Current.user.expenses.find(params[:id])
    @expense.update!(discarded_at: Time.current)
    respond_to do |format|
      format.turbo_stream
      format.html { redirect_to expenses_path, status: :see_other }
    end
  end
end

class Expenses::RestorationsController < ApplicationController
  def create
    Current.user.expenses.find(params[:expense_id]).update!(discarded_at: nil)
    redirect_to expenses_path, status: :see_other
  end
end
```

## Tell screen readers

A stream that adds a row changes the page without a word to a screen reader. `turbo_stream.lc_announce` has it read out, and shows nothing. `politeness: :assertive` interrupts what is being read, so keep it for what can't wait. The same message twice is read twice.

```erb
<%# app/views/expenses/create.turbo_stream.erb %>
<%= turbo_stream.prepend "expenses", @expense %>
<%= turbo_stream.lc_announce "Expense added." %>
```

From your own script, `announce` writes to the same live region.

```javascript
import { announce } from "lostcoords/ui/helpers/announce"

announce("Copied to the clipboard.")
announce("Your session ends in one minute.", "assertive")
```

Online: https://ui.lostcoords.com/requests
