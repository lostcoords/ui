module Lostcoords::Ui
  module Field
    extend Component
    component classes: %w[lc-field lc-field--sm lc-label lc-label--sm], slots: %w[field field-description field-error field-label field-optional]
    element :div
    option :label, "The label", required: true
    option :id, "The control's id, which the label, hint and error follow", required: true
    option :hint, "A line under the control that describes it"
    option :error, "A message or a list of them, such as record.errors.full_messages_for(:name); marks the control invalid"
    flag :required, "Marks the control required"
    flag :optional, "Says \"(optional)\" after the label, for a form whose fields are mostly required"
    option :size, "sm is the compact field for dense forms, with a caption label closer to its control", %i[md sm]
  end

  module Fieldset
    extend Component
    component classes: %w[lc-fieldset lc-fieldset--sm], slots: %w[fieldset]
    element :fieldset
    option :legend, "Names the group", required: true
    option :id, "With an id, aria-describedby points at the hint and error"
    option :hint, "As on lc_field"
    option :error, "As on lc_field; marks the fieldset data-invalid"
    option :size, "As on lc_field", Field.values(:size)
    option :skip_if, "A CSS selector: inside lc_form_steps, while it matches in the form the fieldset is hidden and disabled, so its fields neither stop Next nor submit", default: nil
  end

  module ErrorSummary
    extend Component
    component slots: %w[error-summary error-summary-list]
    element :div
    argument :errors, "A list of [message, control_id], a model's errors, or plain messages"
    option :title, "The alert's title", default: -> { Support.t("lostcoords.ui.error_summary.title") }
  end

  # The keywords of a form control the kit draws a box around (lc_checkbox's label, lc_select's
  # span, a grouped lc_input's span, lc_combobox's and lc_tag_input's root) split between the two:
  # class:, style:, hidden:, data: and the box's other attributes place and mark the box; the
  # control's id, aria:, its element's own attributes (name:, disabled:, required:, autocomplete:,
  # placeholder:) and the global attributes that work it (autofocus:, inputmode:, tabindex:) reach
  # the control, so lc_field's `**field` wires it. input_attributes: takes the control's others.
  module Control
    GLOBAL = %w[id aria autofocus autocapitalize autocorrect enterkeyhint inputmode spellcheck tabindex writingsuggestions].to_set.freeze

    def self.control?(key, tag) = GLOBAL.include?(key.to_s) || Component::Html::ELEMENTS.fetch(tag.to_s).include?(key.to_s)
  end

  module FieldHelper
    # A label, a control, a hint and the control's errors. It yields the control's attributes; splat
    # them into the control with `**field`.
    def lc_field(**options, &block)
      Field.parse(options) => [ { label:, id:, hint:, error:, required:, optional:, size: }, attributes ]
      lc_label!(label, :label)
      lc_label!(id, :id)
      raise ArgumentError, "a field is required or optional, not both" if required && optional

      errors = Array(error).compact_blank
      descriptions = [ ("#{id}-hint" if hint.present?), ("#{id}-error" if errors.any?) ].compact
      control = { id: id, required: (true if required), aria: { describedby: descriptions.presence&.join(" "), invalid: (true if errors.any?), required: (true if required) } }
      note = tag.span(lc_t("lostcoords.ui.field.optional"), data: { slot: "field-optional" }) if optional
      tag.div(**lc_attributes({ class: lc_class("lc-field", (size unless size == :md)), data: { slot: "field", invalid: (true if errors.any?) } }, attributes)) do
        safe_join([
          tag.label(safe_join([ label, note ].compact, " "), id: "#{id}-label", for: id, class: lc_class("lc-label", (size unless size == :md)), data: { slot: "field-label" }),
          (lc_within_field(id: id.to_s, label_id: "#{id}-label") { capture(Parts::Field.new(self, id, control), &block) } if block),
          *lc_field_messages(id, hint, errors)
        ].compact)
      end
    end

    # Names a group of controls that no single label can: toggles, a picker, several inputs. The
    # legend's slot follows the fieldset's.
    def lc_fieldset(**options, &block)
      Fieldset.parse(options) => [ { legend:, id:, hint:, error:, size:, skip_if: }, attributes ]
      lc_label!(legend, :legend)
      errors = Array(error).compact_blank
      described = [ ("#{id}-hint" if id && hint.present?), ("#{id}-error" if id && errors.any?) ].compact.presence&.join(" ")
      defaults = { id: id, class: lc_class("lc-fieldset", (size unless size == :md)), aria: { describedby: described }, data: { slot: "fieldset", invalid: (true if errors.any?), lc_skip_if: skip_if } }
      fieldset = lc_attributes(defaults, attributes)
      tag.fieldset(**fieldset) do
        safe_join([
          tag.legend(legend, class: lc_class("lc-label", (size unless size == :md)), data: { slot: "#{fieldset.dig(:data, :slot)}-legend" }),
          (capture(&block) if block),
          *lc_field_messages(id, hint, errors)
        ].compact)
      end
    end

    # One box that says what went wrong, for the top of a form that failed. errors is a list of
    # [message, control_id]: each message links to its control, and a message with no id is plain
    # text. A model's errors (record.errors, or some of them) and plain strings are messages with
    # no link; form.error_summary links a model's errors to the builder's fields. It is one alert,
    # focused when the page or the Turbo response renders, so a screen reader reads it once and the
    # keyboard starts at it. With no errors, or nil, it renders nothing.
    def lc_error_summary(errors, **options)
      ErrorSummary.parse(options) => [ { title: }, attributes ]
      errors = Array(errors).map { |error| error.respond_to?(:full_message) ? [ error.full_message ] : Array(error) }
        .map { |message, id| [ message, id ] }.reject { |message, _| message.blank? }
      return if errors.empty?

      lc_alert(title: title, tone: :destructive, **lc_attributes({ tabindex: -1, autofocus: true, data: { slot: "error-summary" } }, attributes)) do
        tag.ul(data: { slot: "error-summary-list" }) do
          safe_join(errors.map { |message, id| tag.li(id.present? ? link_to(message, "##{id}", class: "lc-link") : message) })
        end
      end
    end

    private
      # [box, control]: a form control's keywords split as Control says, input_attributes on the control's.
      def lc_control_attributes(attributes, tag, input_attributes = {})
        control, box = lc_normalize_attributes(attributes).partition { |key, _| Control.control?(key, tag) }.map(&:to_h)
        [ box, lc_attributes(control, input_attributes) ]
      end

      # A control inside lc_field with the field's id reads it here: lc_select_trigger names itself from
      # the field's label and its own value. A nested field restores the outer one.
      def lc_within_field(field)
        previous, @_lc_field = @_lc_field, field
        yield
      ensure
        @_lc_field = previous
      end

      # The hint and the errors under a control. An error starts with a hidden "Error: ", so it differs
      # from the hint by more than colour; lc_error_summary is what announces a failed form.
      def lc_field_messages(id, hint, errors, as: :p)
        [
          (content_tag(as, hint, id: ("#{id}-hint" if id), data: { slot: "field-description" }) if hint.present?),
          (content_tag(as, safe_join([ tag.span(lc_t("lostcoords.ui.field.error_prefix"), class: "lc-sr-only"), safe_join(errors, tag.br) ]), id: ("#{id}-error" if id), data: { slot: "field-error" }) if errors.any?)
        ].compact
      end
  end
end
