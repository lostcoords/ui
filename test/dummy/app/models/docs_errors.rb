# The code and the sources of the errors guide.
module DocsErrors
  SOURCES = {
    idempotency: [ "IETF, The Idempotency-Key HTTP header field (draft)", "https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/" ],
    stripe: [ "Stripe, Idempotent requests", "https://docs.stripe.com/api/idempotent_requests" ],
    retry_after: [ "RFC 9110, Retry-After", "https://www.rfc-editor.org/rfc/rfc9110#section-10.2.3" ],
    semantics: [ "RFC 9110, Status codes", "https://www.rfc-editor.org/rfc/rfc9110#name-status-codes" ],
    problem: [ "RFC 9457, Problem details for HTTP APIs", "https://www.rfc-editor.org/rfc/rfc9457" ],
    jitter: [ "AWS, Exponential backoff and jitter", "https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/" ],
    retries: [ "AWS Builders' Library, Timeouts, retries and backoff with jitter", "https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/" ],
    nng_limits: [ "NN/g, Response-time limits", "https://www.nngroup.com/articles/response-times-3-important-limits/" ],
    kamal_proxy: [ "kamal-proxy", "https://github.com/basecamp/kamal-proxy" ],
    rate_limit: [ "Rails API, ActionController::RateLimiting", "https://api.rubyonrails.org/classes/ActionController/RateLimiting/ClassMethods.html" ],
    exceptions_app: [ "Rails guides, config.exceptions_app", "https://guides.rubyonrails.org/configuring.html#config-exceptions-app" ],
    turbo_forms: [ "Turbo handbook, Form submissions", "https://turbo.hotwired.dev/handbook/drive#form-submissions" ],
    turbo_refreshes: [ "Turbo handbook, Page refreshes", "https://turbo.hotwired.dev/handbook/page_refreshes" ],
    cable_monitor: [ "Action Cable, ConnectionMonitor", "https://github.com/rails/rails/blob/main/actioncable/app/javascript/action_cable/connection_monitor.js" ],
    swr: [ "SWR, Error handling", "https://swr.vercel.app/docs/error-handling" ],
    tanstack_retries: [ "TanStack Query, Query retries", "https://tanstack.com/query/latest/docs/framework/react/guides/query-retries" ],
    tanstack_mutations: [ "TanStack Query, Mutations", "https://tanstack.com/query/latest/docs/framework/react/guides/mutations" ],
    htmx_events: [ "htmx, Events", "https://htmx.org/events/" ]
  }.freeze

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

  # The kit's own failure handling in one place: what the app does about each, never more.
  CONTROLLER = <<~RUBY.strip.freeze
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
  RUBY

  RECEIPTS = <<~SH.strip.freeze
    bin/rails g lostcoords_ui:saves_once
    bin/rails db:migrate

    # Receipts expire after 24 hours; a job deletes them now and then.
    Lostcoords::Ui::SavesOnce::Receipt.prune
  SH

  ERROR_PAGES = <<~RUBY.strip.freeze
    # config/application.rb: the app's own pages, in the app's layout, for what Rails rescues.
    config.exceptions_app = routes

    # config/routes.rb
    match "/404", to: "errors#show", via: :all, defaults: { status: 404 }
    match "/422", to: "errors#show", via: :all, defaults: { status: 422 }
    match "/500", to: "errors#show", via: :all, defaults: { status: 500 }

    class ErrorsController < ApplicationController
      # The page renders in the layout, with lc_toast_region(requests: true): a form that
      # gets it is answered by the app, and Turbo shows it.
      def show = render "errors/\#{params[:status]}", status: params[:status].to_i
    end
  RUBY

  TELEMETRY = <<~JS.strip.freeze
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
  JS

  STREAM_STATE = <<~ERB.strip.freeze
    <%# html[data-lc-stream-disconnected] is there while a stream source has been down for 3 s. %>
    <%= lc_text "Live updates are paused. Reconnecting…", size: :small, tone: :muted,
          class: "hidden in-data-lc-stream-disconnected:block" %>
  ERB

  OWN_FETCH = <<~JS.strip.freeze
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
  JS

  TS_ERROR_PAGE = <<~TSX.strip.freeze
    // app/errors.tsx: the page is rendered in the layout, which holds <LcToastRegion requests />
    export function notFound() {
      const page = <Layout><ErrorPage status={404} /></Layout>
      return new Response(String(page), { status: 404, headers: { "Content-Type": "text/html; charset=utf-8" } })
    }
  TSX

  TS_STREAM_REFRESH = <<~TSX.strip.freeze
    // hx-sse reconnects by itself. Each connection fetches the list again, which catches up on what was missed.
    <div id="stream" hx-sse:connect="/feed/stream"></div>
    <ul id="feed" hx-get="/feed" hx-trigger="htmx:sse:after:connection from:#stream" hx-swap="outerMorph"></ul>
  TSX
end
