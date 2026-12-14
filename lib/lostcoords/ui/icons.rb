require "json"

module Lostcoords::Ui
  # The vendored Heroicons, each stored as its <svg> attributes and inner markup (bin/update-icons), and an
  # app's own: every <name>.svg in the app's app/assets/icons is an icon of that name, whatever helper takes
  # a name (lc_icon "rubyonrails"). An app's file wins over a Heroicon of the same name, so an app can swap
  # one; variant: has no say in it. The file is any single-<svg> file: its attributes and drawing are kept
  # (a file that sets no fill draws in the text colour, as a Heroicon does), its <title>, role and size
  # are dropped, since the icon is decoration the helper's label: names and the stylesheet sizes.
  module Icons
    def self.fetch(name, variant)
      app(name) || (name.to_s.start_with?("brand-") ? brands : catalog.fetch(variant.to_s)).fetch(name.to_s)
    rescue KeyError
      raise ArgumentError, "Unknown icon #{name.inspect} with variant #{variant.inspect}: not a built-in icon, and #{directory.join("#{name}.svg")} does not exist"
    end

    class << self
      # Where the app's icons are; a test points it elsewhere.
      attr_writer :directory

      # app/assets/icons of the app the kit is in, or nil where there is no app.
      def directory = @directory || Rails.root&.join("app/assets/icons")
    end

    def self.app(name)
      path = directory&.join("#{name}.svg")
      return unless path&.file? && name.to_s.match?(/\A[\w-]+\z/)

      @app = {} unless defined?(@app)
      cached = @app[path.to_s]
      return cached.last if cached&.first == path.mtime

      @app[path.to_s] = [ path.mtime, parse(path.read, path) ]
      @app[path.to_s].last
    end

    def self.parse(source, path)
      svg = Nokogiri::XML(source).root
      raise ArgumentError, "#{path} is not an SVG file" unless svg&.name == "svg"

      attributes = svg.attributes.transform_values(&:value).except("role", "class", "id", "width", "height", "style")
      attributes["fill"] ||= "currentColor"
      attributes["xmlns"] = "http://www.w3.org/2000/svg"
      body = svg.children.reject { it.name == "title" }.map { it.to_xml(save_with: Nokogiri::XML::Node::SaveOptions::AS_XML | Nokogiri::XML::Node::SaveOptions::NO_DECLARATION) }.join
      { "attributes" => attributes, "body" => body }.freeze
    end

    # Brand marks are monochrome and independent of the Heroicons variant.
    def self.brands
      @brands ||= JSON.parse(File.read(Lostcoords::Ui::Engine.root.join("packages/ui/icons/brands.json")), freeze: true)
    end

    def self.catalog
      @catalog ||= JSON.parse(File.read(Lostcoords::Ui::Engine.root.join("packages/ui/icons/icons.json")), freeze: true).fetch("icons")
    end
  end
end
