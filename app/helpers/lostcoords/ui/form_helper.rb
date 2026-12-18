require_relative "card_helper"
require_relative "layout_helper"

module Lostcoords::Ui
  module Form
    extend Component
  end

  module FormHelper
    # form_with with Lostcoords::Ui::FormBuilder, so form.text_field, form.field and form.submit
    # render the kit's controls. Everything else is form_with's. auto_submit: and optimistic: mark
    # it for `import "lostcoords/ui"` (data-lc-autosubmit, data-lc-optimistic).
    # form_with's own options. The rest are the form's attributes: form_with itself keeps only id:, class: and data:
    # of them, and drops the others, such as an hx-post: or a title:.
    FORM_WITH_OPTIONS = [ *Component::Html::VIA.fetch("form_with").map(&:to_sym), :method ].freeze
    # form_with's options that only Ruby has, taken before the kit's options are checked: TSX builds no fields
    # (so it has no builder), and its LcFormWith takes modelErrors where Ruby reads the errors from model:.
    RUBY_FORM_WITH_OPTIONS = %i[builder allow_method_names_outside_object enforce_utf8].freeze

    def lc_form_with(**options, &block)
      rails = options.extract!(*RUBY_FORM_WITH_OPTIONS)
      builder = rails.delete(:builder) || Lostcoords::Ui::FormBuilder
      raise ArgumentError, "builder: takes Lostcoords::Ui::FormBuilder or a subclass of it" unless builder.is_a?(Class) && builder <= Lostcoords::Ui::FormBuilder
      Form.parse(options) => [ { variant:, padding:, gap:, html:, validate:, warn_unsaved:, draft:, auto_submit:, optimistic: }, options ]
      card = variant == :card
      raise ArgumentError, "auto_submit: takes true or a nonnegative number of milliseconds" if auto_submit.is_a?(Integer) && auto_submit.negative?
      raise ArgumentError, "optimistic: takes { selector => { attribute => value } }" unless optimistic.nil? || (optimistic.is_a?(Hash) && optimistic.values.all?(Hash))
      gap ||= :inset if card
      classes = [
        "lc-form",
        (lc_class("lc-card", (:"padding-#{padding}" unless padding == :md)) if card),
        (lc_class("lc-stack", (gap unless gap == :content)) if gap)
      ]
      # form_with's own options (model:, url:, scope:) pass through; the form's attributes, given
      # as html: or at the top level, add to the kit's.
      data = {
        slot: ("card" if card), lc_autosubmit: ((auto_submit.is_a?(Symbol) ? auto_submit.to_s : "") if auto_submit), lc_autosubmit_delay: (auto_submit if auto_submit.is_a?(Integer)),
        lc_optimistic: optimistic&.to_json, **lc_form_behaviour(validate, warn_unsaved, draft, options[:model])
      }
      attributes = lc_attributes(lc_attributes({ class: classes, data: data }, html), options.except(*FORM_WITH_OPTIONS))
      form_with(**options.slice(*FORM_WITH_OPTIONS), **rails, html: attributes, builder:, &block)
    end

    private
      # The data attributes the kit's scripts act on. A form rendered with a model's errors holds
      # changes it hasn't saved, so it starts dirty.
      def lc_form_behaviour(validate, warn_unsaved, draft, model)
        tracked = warn_unsaved || draft
        {
          lc_validate: ((validate == :input ? "input" : "") if validate),
          lc_warn_unsaved: ((warn_unsaved.is_a?(String) ? warn_unsaved : lc_t("lostcoords.ui.unsaved.question")) if warn_unsaved),
          lc_warn_unsaved_description: (lc_t("lostcoords.ui.unsaved.description") if warn_unsaved),
          lc_warn_unsaved_accept: (lc_t("lostcoords.ui.unsaved.accept") if warn_unsaved),
          lc_warn_unsaved_discard: ((warn_unsaved.is_a?(String) ? warn_unsaved : lc_t("lostcoords.ui.unsaved.discard")) if warn_unsaved),
          lc_warn_unsaved_discard_accept: (lc_t("lostcoords.ui.unsaved.discard_accept") if warn_unsaved),
          lc_draft: ("" if draft),
          lc_dirty: ("" if tracked && model.respond_to?(:errors) && model.errors.any?)
        }
      end
  end
end
