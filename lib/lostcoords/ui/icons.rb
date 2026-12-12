require "json"

module Lostcoords::Ui
  # The vendored Heroicons, each stored as its <svg> attributes and inner markup (bin/update-icons).
  module Icons
    def self.fetch(name, variant)
      catalog.fetch(variant.to_s).fetch(name.to_s)
    rescue KeyError
      raise ArgumentError, "Unknown Heroicon #{name.inspect} with variant #{variant.inspect}"
    end

    def self.catalog
      @catalog ||= JSON.parse(File.read(Lostcoords::Ui::Engine.root.join("packages/ui/icons/icons.json")), freeze: true).fetch("icons")
    end
  end
end
