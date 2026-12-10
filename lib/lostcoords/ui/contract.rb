require "json"

module Lostcoords::Ui
  # What an app may hook into from its own markup, CSS and JavaScript: the kit's classes and
  # utilities, part slots, --lc-* variables, data-lc-* attributes, controllers and events. It is the
  # surface every component declares (Lostcoords::Ui::Component), which a test holds to the names
  # the source uses, and the docs publish it at /contract.json. An app checks itself against it
  # with assert_lc_contract (lostcoords/ui/test/contract_assertions).
  module Contract
    extend self

    # The names of each kind, and the options that still work but warn, each with the release that
    # removes it.
    def to_h = Component::KINDS.to_h { |kind| [ kind, Component.surface(kind) ] }.merge(deprecations: Component.deprecations)

    def to_json(*) = JSON.pretty_generate(to_h) + "\n"

    Component::KINDS.each { |kind| define_method(kind) { Component.surface(kind) } }

    # Whether a --lc-* name is one the contract lists, by itself or in a family.
    def variable?(name)
      variables.any? { |known| known.end_with?("-*") ? name.start_with?(known.delete_suffix("*")) : known == name }
    end

    # Whether a data-lc-* attribute is Stimulus wiring for one of the kit's controllers.
    def wiring?(attribute)
      controllers.any? { |identifier| attribute.match?(/\Adata-#{identifier}-(?:target|outlet|[\w-]+-(?:value|class))\z/) }
    end
  end
end
