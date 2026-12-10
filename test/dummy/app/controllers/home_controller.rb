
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

  # A page the request examples load into their Turbo frames: the static export has no server.
  def example_project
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
    render plain: DocsReference.text, content_type: "text/plain"
  end

  def search
    render plain: DocsSearch.json, content_type: "application/json"
  end

  def emoji_catalog
    render template: "lostcoords/ui/emoji_catalog/show", layout: false
  end
end
