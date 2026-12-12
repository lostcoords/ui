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

A request that fails (a 5xx, no answer, a timeout, an expired session) leaves the screen as it was and shows one toast with Retry. What each status should answer, Retry, offline, timeouts and Save once are in the [Errors guide](https://ui.lostcoords.com/errors).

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
