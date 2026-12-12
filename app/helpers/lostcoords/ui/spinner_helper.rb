module Lostcoords::Ui
  module Spinner
    extend Component
    component classes: %w[lc-spinner lc-spinner--lg lc-spinner--sm], slots: %w[spinner], variables: %w[--lc-spinner-color --lc-spinner-track]
    element :span
    option :size, "Its size", %i[sm md lg], default: :md
    option :label, "Announced with role=\"status\"; nil hides the spinner, for one beside text that says what is loading", default: -> { Support.t("lostcoords.ui.spinner.label") }, allow_nil: true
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
