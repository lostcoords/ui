# The code on the requests guide: what the layout renders, and how a view or a script reacts to a
# request in flight, a failed one and one that can be undone.
module DocsRequests
  LAYOUT = <<~ERB.strip.freeze
    <%# app/views/layouts/application.html.erb, before </body> %>
    <%= lc_toast_region id: "toasts", requests: true %>
    <%= lc_confirm_dialog %>
  ERB

  PENDING = <<~ERB.strip.freeze
    <%= link_to "Next week", schedule_path(week: @week.next), class: "lc-pending:opacity-60" %>

    <%= lc_form_with model: @comment do |form| %>
      <%= form.field :body, as: :text_area %>
      <%= form.submit "Post" %>
      <%= lc_text "Posting…", size: :small, tone: :muted, class: "invisible in-lc-pending:visible", aria: { hidden: true } %>
    <% end %>
  ERB

  FAILED = <<~JS.strip.freeze
    // The chat form shows its own message, with its own Retry, instead of the toast.
    document.addEventListener("lc-request:failed", (event) => {
      const form = event.target.closest?.("#new_message")
      if (!form) return

      event.preventDefault()
      const notice = form.querySelector("[data-send-failed]")
      notice.hidden = false
      notice.querySelector("button").onclick = () => event.detail.retry()
    })
  JS

  REPORT = <<~JS.strip.freeze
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
  JS

  IDEMPOTENT = <<~RUBY.strip.freeze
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
  RUBY

  UNDO_STREAM = <<~ERB.strip.freeze
    <%# app/views/expenses/destroy.turbo_stream.erb %>
    <%= turbo_stream.remove @expense %>
    <%= turbo_stream.append "toasts" do %>
      <%= lc_toast "Expense deleted.", tone: :success, undo: expense_restoration_path(@expense) %>
    <% end %>
  ERB

  UNDO_CONTROLLERS = <<~RUBY.strip.freeze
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
  RUBY

  ANNOUNCE = <<~ERB.strip.freeze
    <%# app/views/expenses/create.turbo_stream.erb %>
    <%= turbo_stream.prepend "expenses", @expense %>
    <%= turbo_stream.lc_announce "Expense added." %>
  ERB

  ANNOUNCE_JS = <<~JS.strip.freeze
    import { announce } from "lostcoords/ui/helpers/announce"

    announce("Copied to the clipboard.")
    announce("Your session ends in one minute.", "assertive")
  JS
end
