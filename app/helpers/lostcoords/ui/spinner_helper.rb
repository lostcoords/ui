module Lostcoords::Ui
  module Spinner
    extend Component
  end

  module SpinnerHelper
    def lc_spinner(**options)
      Spinner.parse(options) => [ { size:, label: }, attributes ]
      defaults = { class: lc_class("lc-spinner", (size unless size == :md)), role: ("status" if label.present?), aria: { hidden: (true if label.blank?) }, data: { slot: "spinner" } }
      tag.span(**lc_attributes(defaults, attributes)) do
        tag.span(label, class: "lc-sr-only") if label.present?
      end
    end
  end
end
