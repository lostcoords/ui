# The guides, in the navigation's order, each one topic's only home. The navigation, search,
# llms.txt and the bundled Markdown (doc/guides/<slug>.md) read this list.
module DocsGuides
  # group: where the navigation lists it (GROUPS). label: its name there, when shorter than the title.
  # stub: a page whose content is still to be written: it says what it will hold.
  Guide = Data.define(:slug, :title, :summary, :group, :label, :stub) do
    def initialize(slug:, title:, summary:, group:, label: nil, stub: false) = super(slug:, title:, summary:, group:, label: label || title, stub:)

    def path = "/#{slug}"
    def action = slug.tr("-", "_")
  end

  # The navigation's groups, in order. Components is the list of component pages, and the links that are no
  # guide (the home page, the component page of layout and type, the JSON files) are in showcase/_navigation.
  GROUPS = %w[Start Foundations Components Patterns Hosts Checks\ and\ testing Reference].freeze

  ALL = [
    Guide.new(slug: "installation", title: "Installation", group: "Start", summary: "Requirements, the gem, the stylesheet, the JavaScript and what renders once in the layout."),
    Guide.new(slug: "agents", title: "Agents", group: "Start", stub: true, summary: "The rules an agent follows, and the files that teach them."),
    Guide.new(slug: "theming", title: "Theming", group: "Foundations", label: "Theming and tokens", summary: "How the kit is styled, the option vocabulary, colours, dark mode, every --lc-* setting, motion."),
    Guide.new(slug: "motion", title: "Motion", group: "Foundations", summary: "How long, which curve, reduced motion, the tokens and assert_lc_motion, each rule sourced."),
    Guide.new(slug: "accessibility", title: "Accessibility", group: "Foundations", stub: true, summary: "What the kit does for keyboards and screen readers, and what stays with your app."),
    Guide.new(slug: "events", title: "Events", group: "Foundations", summary: "Every event the kit dispatches: detail, bubbling, cancelling, and how to use it in Stimulus and htmx."),
    Guide.new(slug: "strings", title: "Strings and languages", group: "Foundations", stub: true, summary: "The words the kit shows and how to translate them."),
    Guide.new(slug: "browser-support", title: "Browser support", group: "Foundations", summary: "The browser floor and each newer feature the kit uses."),
    Guide.new(slug: "forms", title: "Forms", group: "Patterns", summary: "The form builder, live validation, unsaved changes and drafts, autosubmit, optimistic forms, steps."),
    Guide.new(slug: "requests", title: "Requests", group: "Patterns", summary: "Pending states, failures and Retry, offline, the Idempotency-Key, update at once or wait, undo."),
    Guide.new(slug: "errors", title: "Errors", group: "Patterns", summary: "What to answer by status, timeouts, expired sessions, Retry-After, save once, streams, error pages, telemetry."),
    Guide.new(slug: "performance", title: "Performance", group: "Patterns", summary: "What the kit costs a page: restyles, animation, scripts, delegated listeners, module preloads."),
    Guide.new(slug: "fast-pages", title: "Fast pages", group: "Patterns", summary: "Your pages by what a person feels: taps, the next page, the first load, stillness."),
    Guide.new(slug: "turbo", title: "Turbo and Stimulus", group: "Hosts", summary: "Morphs, dialogs in frames, the cache, lazy frames, polling, transitions, Stimulus, overlays, hotkeys, the JavaScript API."),
    Guide.new(slug: "htmx", title: "TypeScript and htmx", group: "Hosts", label: "htmx", summary: "The htmx host: install, four ways to toast, pending, failures, confirm, uploads, polling, lc-check."),
    Guide.new(slug: "javascript", title: "JavaScript", group: "Hosts", stub: true, summary: "Your own scripts beside the kit, and the events they listen for."),
    Guide.new(slug: "testing", title: "Testing your app", group: "Checks and testing", label: "Checks and testing", summary: "assert_lc_contract, assert_lc_views, assert_lc_stylesheet, page and work budgets, strict options, system tests."),
    Guide.new(slug: "rules", title: "Rules", group: "Reference", stub: true, summary: "The rules an app follows, each with the check that enforces it.")
  ].freeze

  def self.find(slug) = ALL.find { it.slug == slug }
  # Without the stubs: no Markdown, llms.txt line or search entry for a page with nothing in it yet.
  def self.published = ALL.reject(&:stub)
  def self.paths = published.map(&:path)
end
