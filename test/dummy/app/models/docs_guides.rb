# The guides, in the navigation's order, each one topic's only home. The navigation, search,
# llms.txt and the bundled Markdown (doc/guides/<slug>.md) read this list.
module DocsGuides
  Guide = Data.define(:slug, :title, :summary) do
    def path = "/#{slug}"
    def action = slug.tr("-", "_")
  end

  ALL = [
    Guide.new("installation", "Installation", "Requirements, the gem, the stylesheet, the JavaScript and what renders once in the layout."),
    Guide.new("theming", "Theming", "How the kit is styled, the option vocabulary, colours, dark mode, every --lc-* setting, motion."),
    Guide.new("forms", "Forms", "The form builder, live validation, unsaved changes and drafts, autosubmit, optimistic forms, steps."),
    Guide.new("requests", "Requests", "Pending states, failures and Retry, offline, the Idempotency-Key, update at once or wait, undo."),
    Guide.new("events", "Events", "Every event the kit dispatches: detail, bubbling, cancelling, and how to use it in Stimulus and htmx."),
    Guide.new("errors", "Errors", "What to answer by status, timeouts, expired sessions, Retry-After, save once, streams, error pages, telemetry."),
    Guide.new("turbo", "Turbo and Stimulus", "Morphs, dialogs in frames, the cache, lazy frames, polling, transitions, Stimulus, overlays, hotkeys, the JavaScript API."),
    Guide.new("htmx", "TypeScript and htmx", "The htmx host: install, four ways to toast, pending, failures, confirm, uploads, polling, lc-check."),
    Guide.new("performance", "Performance", "What the kit costs a page: restyles, animation, scripts, delegated listeners, module preloads."),
    Guide.new("fast-pages", "Fast pages", "Your pages by what a person feels: taps, the next page, the first load, stillness."),
    Guide.new("motion", "Motion", "How long, which curve, reduced motion, the tokens and assert_lc_motion, each rule sourced."),
    Guide.new("testing", "Testing your app", "assert_lc_contract, assert_lc_views, assert_lc_stylesheet, page and work budgets, strict options, system tests."),
    Guide.new("browser-support", "Browser support", "The browser floor and each newer feature the kit uses.")
  ].freeze

  def self.find(slug) = ALL.find { it.slug == slug }
  def self.paths = ALL.map(&:path)
end
