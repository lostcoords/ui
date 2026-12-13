module Lostcoords::Ui
  module Spinner
    extend Component
  end

  module SpinnerHelper
    def lc_spinner(**options)
      Spinner.parse(options) => [ { label: } => look, attributes ]
      defaults = { role: ("status" if label.present?), aria: { hidden: (true if label.blank?) } }
      lc_element(Spinner, look, attributes, (tag.span(label, class: "lc-sr-only") if label.present?), defaults)
    end
  end
end
