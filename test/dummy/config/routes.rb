Rails.application.routes.draw do
  root "home#index"
  get "api", to: "home#api"
  get "contract", to: "home#contract"
  get "llms", to: "home#llms"
  get "llms-rails", to: "home#llms_rails", as: :llms_rails
  get "llms-typescript", to: "home#llms_typescript", as: :llms_typescript
  # llms-full.txt was every page in one file; each host's file replaced it.
  get "llms-full.txt", to: redirect("/llms-rails.txt", status: 301)
  # The Markdown the gem ships in doc/, as doc/guides/forms.md.
  get "doc/:kind/:file", to: "home#markdown", as: :markdown, constraints: { kind: /guides|components/, file: /[\w-]+\.md/ }
  get "components", to: "home#components"
  get "components/:component", to: "home#component", as: :component
  get "wada-license", to: "home#palette_license"
  get "installation", to: "home#installation"
  get "starter", to: "home#starter"
  get "search", to: "home#search"
  get "theming", to: "home#theming"
  get "performance", to: "home#performance"
  get "fast-pages", to: "home#fast_pages", as: :fast_pages
  get "forms", to: "home#forms"
  get "requests", to: "home#requests"
  get "turbo", to: "home#turbo"
  get "htmx", to: "home#htmx", as: :htmx
  get "testing", to: "home#testing"
  get "motion", to: "home#motion", as: :motion
  get "errors", to: "home#errors", as: :errors
  get "events", to: "home#events", as: :events
  get "browser-support", to: "home#browser_support", as: :browser_support
  get "interface-design", to: "home#interface_design", as: :interface_design
  %w[agents accessibility strings javascript rules].each { get it, to: "home##{it}", as: it.to_sym }
  get "tokens", to: redirect("/theming", status: 301)
  get "emoji-catalog", to: "home#emoji_catalog"
  get "examples/lazy-frame", to: "examples#lazy_frame", as: :example_lazy_frame
  get "examples/note-form", to: "examples#note_form", as: :example_note_form
  get "examples/project-settings", to: "examples#project_settings", as: :example_project_settings
  get "examples/build-status", to: "examples#build_status", as: :example_build_status
  get "examples/menu-items", to: "examples#menu_items", as: :example_menu_items
  get "examples/changelog/:page", to: "examples#changelog", as: :example_changelog
  # The live validation example's server: a POST, so the static export has no page for it.
  post "projects", to: "docs_projects#create", as: :docs_projects
  get "examples/project", to: "home#example_project", as: :example_project
  get "examples/project/edit", to: "home#example_project_edit", as: :edit_example_project
  get "combobox/cafes", to: "home#combobox_cafes"
  get "combobox/payers", to: "home#combobox_payers"
  # 60 copies of one example in a bare page, for the performance spec; in no navigation or search.
  # Whole pages for the dock and app header specs; in no navigation or search.
  get "fixtures/:page", to: "fixtures#show", as: :fixture
  # A trace a phone sends from fixtures/sheets (fixtures/_trace.html.erb), kept under tmp/traces.
  post "fixtures/traces", to: "fixtures#trace"
  get "stress/:unit", to: "stress#show", as: :stress
end
