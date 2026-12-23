
class HomeController < ApplicationController
  def index
    @sections = Showcase.sections
  end

  def component
    @sections = Showcase.sections
    @section = @sections.find { |section| section.id.to_s == params[:component] }
    raise ActionController::RoutingError, "Not found" unless @section
  end

  def components
    @sections = Showcase.sections
    @components = @sections.reject { |section| section.id == :foundations }.sort_by(&:title)
  end

  def installation
    @sections = Showcase.sections
  end

  def starter
    render plain: DocsInstallation.stylesheet, content_type: "text/css"
  end

  def theming
    @sections = Showcase.sections
  end

  def performance
    @sections = Showcase.sections
  end

  def fast_pages
    @sections = Showcase.sections
  end

  def forms
    @sections = Showcase.sections
  end

  def requests
    @sections = Showcase.sections
  end

  def turbo
    @sections = Showcase.sections
  end

  def htmx
    @sections = Showcase.sections
  end

  def testing
    @sections = Showcase.sections
  end

  # The pages that only read the showcase for the navigation.
  %i[agents accessibility interface_design strings javascript rules].each do |action|
    define_method(action) { @sections = Showcase.sections }
  end

  def errors
    @sections = Showcase.sections
  end

  def events
    @sections = Showcase.sections
  end

  def motion
    @sections = Showcase.sections
  end

  def browser_support
    @sections = Showcase.sections
  end

  # A page the request examples load into their Turbo frames: the static export has no server.
  def example_project
  end

  # The dialog the modal frame example loads: over the docs page from a link, or, on a visit of its
  # own, over the project page, at that page's address.
  def example_project_edit
  end

  def palette_license
    render plain: Rails.root.join("vendor/wada/LICENSE.txt").read
  end

  def api
    render plain: DocsReference.json, content_type: "application/json"
  end

  # What an app may hook into, for assert_lc_contract and for a reader.
  def contract
    render plain: Lostcoords::Ui::Contract.to_json, content_type: "application/json"
  end

  def llms
    render plain: DocsMarkdown.index, content_type: "text/plain"
  end

  def llms_rails
    render plain: DocsMarkdown.full(:rails), content_type: "text/plain"
  end

  def llms_typescript
    render plain: DocsMarkdown.full(:typescript), content_type: "text/plain"
  end

  def markdown
    body = DocsMarkdown.file("#{params[:kind]}/#{params[:file]}")
    raise ActionController::RoutingError, "Not found" unless body

    render plain: body, content_type: "text/markdown"
  end

  def search
    render plain: DocsSearch.json, content_type: "application/json"
  end

  CAFES = [ [ "Kohi Kobo", "Kanda" ], [ "Komorebi Coffee", "Kichijoji" ], [ "Glitch Coffee", "Jimbocho" ], [ "Onibus Coffee", "Nakameguro" ],
    [ "Fuglen", "Tomigaya" ], [ "Koffee Mameya", "Omotesando" ], [ "Little Nap", "Yoyogi" ] ].freeze

  # The combobox example's server: the cafes whose name has the text in q. The static export has no
  # q, so it lists them all.
  def combobox_cafes
    query = params[:q].to_s.strip.downcase
    @cafes = CAFES.select { |name, _| name.downcase.include?(query) }
    render layout: false
  end

  def combobox_payers
    render layout: false
  end

  def emoji_catalog
    render template: "lostcoords/ui/emoji_catalog/show", layout: false
  end
end
