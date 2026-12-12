require_relative "card_helper"
require_relative "layout_helper"

module Lostcoords::Ui
  module Form
    extend Component
    component helpers: %i[lc_form_with], classes: %w[lc-form],
      attributes: %w[
        data-lc-validate data-lc-validate-delay data-lc-validating data-lc-warn-unsaved data-lc-warn-unsaved-description
        data-lc-warn-unsaved-accept data-lc-warn-unsaved-discard data-lc-warn-unsaved-discard-accept data-lc-dirty data-lc-draft data-lc-validate-status
        data-lc-autosubmit data-lc-autosubmit-delay data-lc-optimistic data-lc-value data-lc-label
      ]
    event "lc-validate:start", "A live validation is about to be sent; cancel it to skip the request", detail: { names: "The fields checked" }, cancelable: true
    event "lc-validate:end", "A live validation has been answered", detail: { names: "The fields checked", success: "Whether the form was updated from the answer", response: "The Response, or null", error: "The error thrown, or null" }
    event "lc-unsaved:change", "The form became dirty or clean", detail: { dirty: "Whether it has unsaved changes" }
    event "lc-draft:restore", "A saved draft was put back", detail: { names: "The fields restored" }
    event "lc-optimistic:reverted", "An optimistic change was undone after a failure; cancel it to show no toast", detail: { status: "The HTTP status, or null", error: "The error thrown, or null" }, cancelable: true
    element :form, via: :form_with
    argument :attributes, "form_with's own options, such as model: and url:"
    option :variant, "card makes the form the card, so it needs no wrapper element", %i[default card]
    option :padding, "With variant: :card, the card's padding, as on lc_card", Card.values(:padding)
    option :gap, "Makes the form a stack with this gap, as on lc_stack; inset on a card by default", Stack::GAPS, default: nil
    removed :card, "use variant: :card", "0.24.0"
    option :html, "The form's attributes, as form_with takes them", default: {}
    option :validate, "Validates on the server as a person leaves a field they changed (true) or as they type (:input), and updates only that field; the action renders the form again when lc_validating?", [ false, true, :input ]
    option :warn_unsaved, "Asks before a person leaves the page with changes the form hasn't saved, or closes the dialog the form is in; a string is the question", [ false, true, String ]
    flag :draft, "Keeps what a person types in the tab's session storage and puts it back after Back or a reload, until the form saves; never a password or a file"
    option :auto_submit, "Submits it through Turbo as a field changes: true, or the milliseconds to wait after the last key (300 by default). A change waits for the request in flight. :change sends a text field only once it has changed (it lost focus, or Enter), never while typing; :connect sends the form once as it arrives, not when Back brings it back", [ false, true, Integer, :change, :connect ]
    option :optimistic, "Attributes to set as it submits and put back if it fails, { selector => { attribute => value } }; :scope is the form, nil removes. A second submit waits", default: nil
    aria "aria-invalid", "With validate:, on a field once it fails, with aria-describedby naming its message"
    aria "role=status", "With validate:, reads out each message a check adds or changes"
    aria "aria-busy", "On the form while an autosubmit: request runs"
  end

  module FormHelper
    # form_with with Lostcoords::Ui::FormBuilder, so form.text_field, form.field and form.submit
    # render the kit's controls. Everything else is form_with's. auto_submit: and optimistic: mark
    # it for `import "lostcoords/ui"` (data-lc-autosubmit, data-lc-optimistic).
    FORM_ATTRIBUTES = %i[class data aria id style].freeze

    def lc_form_with(**options, &block)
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
      # as html: or at the top level as form_with takes them, add to the kit's.
      data = {
        slot: ("card" if card), lc_autosubmit: ((auto_submit.is_a?(Symbol) ? auto_submit.to_s : "") if auto_submit), lc_autosubmit_delay: (auto_submit if auto_submit.is_a?(Integer)),
        lc_optimistic: optimistic&.to_json, **lc_form_behaviour(validate, warn_unsaved, draft, options[:model])
      }
      attributes = lc_attributes(lc_attributes({ class: classes, data: data }, html), options.slice(*FORM_ATTRIBUTES))
      form_with(**options.except(*FORM_ATTRIBUTES), html: attributes, builder: Lostcoords::Ui::FormBuilder, &block)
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
