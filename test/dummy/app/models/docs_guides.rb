# The guides, in the navigation's order, each one topic's only home. The navigation, search,
# llms.txt and the bundled Markdown (doc/guides/<slug>.md) read this list.
module DocsGuides
  # group: where the navigation lists it (GROUPS). label: its name there, when shorter than the title.
  Guide = Data.define(:slug, :title, :summary, :group, :label) do
    def initialize(slug:, title:, summary:, group:, label: nil) = super(slug:, title:, summary:, group:, label: label || title)

    def path = "/#{slug}"
    def action = slug.tr("-", "_")
  end

  # The navigation's groups, in order. Components is the list of component pages, and the links that are no
  # guide (the home page, the component page of layout and type, the JSON files) are in showcase/_navigation.
  GROUPS = %w[Start Foundations Components Patterns Hosts Checks\ and\ testing Reference].freeze

  ALL = [
    Guide.new(slug: "installation", title: "Installation", group: "Start", summary: "Requirements, the stylesheet, the scripts and what renders once in the layout."),
    Guide.new(slug: "agents", title: "Agents", group: "Start", summary: "The AGENTS.md block, what it holds, and the Markdown agents read."),
    Guide.new(slug: "theming", title: "Theming", group: "Foundations", label: "Theming and tokens", summary: "Styling, the option vocabulary, colours, dark mode, every --lc-* setting."),
    Guide.new(slug: "interface-design", title: "Interface design", group: "Foundations", summary: "Design app screens that are your own."),
    Guide.new(slug: "motion", title: "Motion", group: "Foundations", summary: "How long, which curve, reduced motion, the tokens and assert_lc_motion, each rule sourced."),
    Guide.new(slug: "accessibility", title: "Accessibility", group: "Foundations", summary: "What the kit does for keyboards and screen readers, and what stays with your app."),
    Guide.new(slug: "events", title: "Events", group: "Foundations", summary: "Every event the kit dispatches: detail, bubbling, cancelling, and how to listen."),
    Guide.new(slug: "strings", title: "Strings and languages", group: "Foundations", summary: "The words the kit shows, and how to change them."),
    Guide.new(slug: "browser-support", title: "Browser support", group: "Foundations", summary: "The floor and each newer feature the kit uses."),
    Guide.new(slug: "forms", title: "Forms", group: "Patterns", summary: "The form builder, live validation, drafts, autosubmit, optimistic forms, steps."),
    Guide.new(slug: "requests", title: "Requests", group: "Patterns", summary: "Pending states, failures and Retry, offline, save once, update at once or wait, undo."),
    Guide.new(slug: "errors", title: "Errors", group: "Patterns", summary: "What to answer by status, timeouts, sessions, Retry-After, save once, streams, error pages, telemetry."),
    Guide.new(slug: "performance", title: "Performance", group: "Patterns", summary: "What the kit costs a page: restyles, animation, scripts, delegated listeners, module preloads."),
    Guide.new(slug: "fast-pages", title: "Fast pages", group: "Patterns", summary: "Your pages by what a person feels: taps, the next page, the first load, stillness."),
    Guide.new(slug: "turbo", title: "Turbo", group: "Hosts", summary: "Morphs, dialogs in frames, the cache, lazy frames, polling, transitions, lang and dir, preloads under a CSP nonce."),
    Guide.new(slug: "htmx", title: "TypeScript and htmx", group: "Hosts", label: "htmx", summary: "The htmx host: toasts, pending, failures, confirm, uploads, polling, lc-check."),
    Guide.new(slug: "javascript", title: "JavaScript", group: "Hosts", summary: "Stimulus beside the kit, overlays from your code, hotkeys, in view, the modules an app may import."),
    Guide.new(slug: "testing", title: "Checks and testing", group: "Checks and testing", summary: "The kit's checks for your tests: names, views, stylesheet, AGENTS.md, budgets, system tests."),
    Guide.new(slug: "rules", title: "Rules", group: "Reference", summary: "The rules an app follows, each with the check that enforces it.")
  ].freeze

  def self.find(slug) = ALL.find { it.slug == slug }
  def self.paths = ALL.map(&:path)
end
