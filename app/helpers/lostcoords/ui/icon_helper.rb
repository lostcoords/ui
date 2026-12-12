module Lostcoords::Ui
  module Icon
    extend Component
    component classes: %w[lc-icon]
    element :svg
    argument :name, "The Heroicon's name, such as \"check\""
    option :variant, "The Heroicons set: outline 24px, solid 24px, mini 20px, micro 16px", %i[outline solid mini micro]
    option :label, "Names it, so it is an image a screen reader announces; without one it is decoration"
    removed :options, "pass the attributes themselves, as in lc_icon(\"x\", class: \"size-4\")", "0.18.0"
    removed :path_options, "style the paths in CSS", "0.18.0"
  end

  module IconHelper
    # A Heroicon.
    def lc_icon(name, **options)
      Icon.parse(options) => [ { variant:, label: }, attributes ]
      icon = Icons.fetch(name, variant)
      naming = label.present? ? { role: "img", aria: { label: label, hidden: nil } } : {}
      tag.svg(icon.fetch("body").html_safe, **lc_attributes(icon.fetch("attributes").merge("class" => "lc-icon"), attributes, naming))
    end
  end
end
