# The code on the requests guide: what the layout renders, and how a view or a script reacts to a
# request in flight, a failed one and one that can be undone.
module DocsRequests
  LAYOUT = <<~ERB.strip.freeze
    <%# app/views/layouts/application.html.erb, before </body> %>
    <%= lc_toast_region id: "toasts", requests: true %>
    <%= lc_confirm_dialog %>
  ERB

  LAYOUT_TSX = <<~TSX.strip.freeze
    {/* app/layout.tsx, before </body> */}
    <LcToastRegion id="lc-toasts" requests />
    <LcConfirmDialog />
  TSX

  PENDING = <<~ERB.strip.freeze
    <%= link_to "Next week", schedule_path(week: @week.next), class: "lc-pending:opacity-60" %>

    <%= lc_form_with model: @comment do |form| %>
      <%= form.field :body, as: :text_area %>
      <%= form.submit "Post" %>
      <%= lc_text "Posting…", size: :small, tone: :muted, class: "invisible in-lc-pending:visible", aria: { hidden: true } %>
    <% end %>
  ERB

  UNDO_STREAM = <<~ERB.strip.freeze
    <%# app/views/expenses/destroy.turbo_stream.erb %>
    <%= turbo_stream.remove @expense %>
    <%= turbo_stream.append "toasts" do %>
      <%= lc_toast "Expense deleted.", tone: :success, undo: expense_restoration_path(@expense) %>
    <% end %>
  ERB

  UNDO_TSX = <<~TSX.strip.freeze
    import { LcToast, toastOob } from "@lostcoords/ui/jsx"

    // The answer to the delete: htmx moves the toast into the layout's region, and the Undo form is
    // sent as any boosted form is (hx-boost on <body>);
    // answer it with HX-Push-Url: false, so the address stays.
    toastOob(<LcToast tone="success" undo="/expenses/3/restoration">Expense deleted.</LcToast>)
  TSX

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
  ANNOUNCE_JS_TS = ANNOUNCE_JS.sub('"lostcoords/ui/helpers/announce"', '"@lostcoords/ui/helpers/announce"').freeze
end
