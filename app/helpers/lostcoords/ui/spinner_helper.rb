module Lostcoords::Ui
  module Spinner
    SIZES = %i[sm md lg].freeze
  end

  module SpinnerHelper
    # label: is announced (role="status"); label: nil hides the spinner, for one beside text that
    # already says what is loading.
    def lc_spinner(size: :md, label: lc_t("lostcoords.ui.spinner.label"), **attributes)
      size = lc_option!(:size, size, Spinner::SIZES)
      defaults = { class: lc_class("lc-spinner", (size unless size == :md)), role: ("status" if label.present?), aria: { hidden: (true if label.blank?) }, data: { slot: "spinner" } }
      tag.span(**lc_attributes(defaults, attributes)) do
        tag.span(label, class: "lc-sr-only") if label.present?
      end
    end
  end
end
