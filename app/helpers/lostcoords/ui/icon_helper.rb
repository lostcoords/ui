module Lostcoords::Ui
  module Icon
    VARIANTS = %i[outline solid mini micro].freeze
  end

  module IconHelper
    # A Heroicon. It is decoration unless label: names it: then it is an image a screen reader announces.
    def lc_icon(name, variant: :outline, label: nil, **attributes)
      icon = Icons.fetch(name, lc_option!(:variant, variant, Icon::VARIANTS))
      naming = label.present? ? { role: "img", aria: { label: label, hidden: nil } } : {}
      tag.svg(icon.fetch("body").html_safe, **lc_attributes(icon.fetch("attributes").merge("class" => "lc-icon"), attributes, naming))
    end
  end
end
