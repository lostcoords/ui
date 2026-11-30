module Lostcoords::Ui
  module StructuresHelper
    INPUT_TYPES = %i[text search email password tel url number date time datetime-local month week].freeze

    # plain: true drops the fill, border, padding and height, for a control in an lc_list_field row.
    INPUT_ICON = "pointer-events-none absolute start-3.5 size-4.5 text-muted-foreground"

    # icon: draws a leading icon inside the field, such as a magnifying glass on a search field; the field
    # comes wrapped in a span then, and class: and the other attributes still reach the <input>.
    # variant: :filled is the filled search pill: `lc_input type: :search, variant: :filled, icon: "magnifying-glass"`.
    def lc_input(name: nil, value: nil, type: :text, size: :md, plain: false, icon: nil, variant: :outline, **attributes)
      type = lc_option!(:type, type, INPUT_TYPES)
      raise ArgumentError, "icon: needs a field; plain: true has no room for one" if icon && plain

      data = { slot: "input", plain: (true if plain), variant: (variant unless variant.to_sym == :outline) }.compact
      input = tag.input(**lc_legacy_attributes({ type: type, name: name, value: value, class: lc_input_class(size: size, plain: plain, variant: variant, extra: ("ps-10" if icon)), data: data }, attributes))
      return input unless icon

      tag.span(class: "relative flex min-w-0 items-center", data: { slot: "input-group" }) do
        safe_join([ lc_icon(icon, **{ class: INPUT_ICON, "aria-hidden": true }), input ])
      end
    end

    def lc_textarea(content = nil, name: nil, **attributes, &block)
      tag.textarea(block ? capture(&block) : content, **lc_legacy_attributes({ name: name, class: lc_textarea_class, data: { slot: "textarea" } }, attributes))
    end

    def lc_select(options = nil, name: nil, selected: nil, size: :md, **attributes, &block)
      size = lc_option!(:size, size, Button::SIZES)
      content = block ? capture(&block) : options_for_select(options || [], selected)
      tag.select(content, **lc_legacy_attributes({ name: name, class: lc_select_class(size: size), data: { slot: "select" } }, attributes))
    end

    # Yields the control's attributes; splat them into the control with `**field`. error: takes a
    # message or a list of messages, such as `record.errors.full_messages_for(:name)`.
    # size: :sm is the compact field for dense forms, with a caption label closer to its control.
    def lc_field(label:, id:, hint: nil, error: nil, size: :md, **attributes, &block)
      lc_label!(label, :label)
      lc_label!(id, :id)
      errors = Array(error).compact_blank
      descriptions = [ ("#{id}-hint" if hint.present?), ("#{id}-error" if errors.any?) ].compact
      control = { id: id, aria: { describedby: descriptions.presence&.join(" "), invalid: (true if errors.any?) } }
      tag.div(**lc_legacy_attributes({ class: lc_field_class(size: size), data: { slot: "field", invalid: (true if errors.any?) } }, attributes)) do
        safe_join([
          tag.label(label, id: "#{id}-label", for: id, class: lc_field_label_class(size: size), data: { slot: "field-label" }),
          (lc_within_field(id: id.to_s, label_id: "#{id}-label") { capture(Parts::Field.new(self, id, control), &block) } if block),
          *lc_field_messages(id, hint, errors)
        ].compact)
      end
    end

    # Names a group of controls that no single label can: toggles, a picker, several inputs. With an id,
    # the fieldset's aria-describedby points at the hint and error, as lc_field does for its control.
    # size: :sm matches lc_field's compact size. The legend's slot follows the fieldset's.
    def lc_fieldset(legend:, id: nil, hint: nil, error: nil, size: :md, **attributes, &block)
      lc_label!(legend, :legend)
      errors = Array(error).compact_blank
      described = [ ("#{id}-hint" if id && hint.present?), ("#{id}-error" if id && errors.any?) ].compact.presence&.join(" ")
      defaults = { id: id, class: lc_field_class(size: size, extra: "m-0 min-w-0 border-0 p-0"), aria: { invalid: (true if errors.any?), describedby: described }, data: { slot: "fieldset", invalid: (true if errors.any?) } }
      fieldset = lc_legacy_attributes(defaults, attributes)
      tag.fieldset(**fieldset) do
        safe_join([
          tag.legend(legend, class: lc_field_label_class(size: size, extra: [ "p-0", ("mb-tight" if size.to_s == "sm") ]), data: { slot: "#{fieldset.dig(:data, :slot)}-legend" }),
          (capture(&block) if block),
          *lc_field_messages(id, hint, errors)
        ].compact)
      end
    end

    private

      # A control inside lc_field with the field's id reads it here: lc_select_trigger names itself from
      # the field's label and its own value. A nested field restores the outer one.
      def lc_within_field(field)
        previous, @_lc_field = @_lc_field, field
        yield
      ensure
        @_lc_field = previous
      end
  end
end
