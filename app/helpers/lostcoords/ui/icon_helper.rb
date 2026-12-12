module Lostcoords::Ui
  module Icon
    extend Component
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
