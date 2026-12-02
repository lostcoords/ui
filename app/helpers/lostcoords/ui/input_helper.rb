module Lostcoords::Ui
  module Input
    TYPES = %i[text search email password tel url number date time datetime-local month week otp].freeze
    # :filled is a filled pill with no edge, the lc_search look, for search inside a picker or sheet.
    # :plain is text and nothing else, for a control inside a row that draws the focus ring itself,
    # such as lc_list_field.
    VARIANTS = %i[outline filled plain].freeze
    # What each type means for the keyboard and for autofill; a caller's attributes win.
    TYPE_DEFAULTS = {
      email: { autocapitalize: "none", spellcheck: false, autocomplete: "email" },
      tel: { autocomplete: "tel" },
      url: { autocapitalize: "none", spellcheck: false },
      otp: { type: "text", inputmode: "numeric", autocomplete: "one-time-code" }
    }.freeze
    # A number typed as text, so nothing spins, scrolls or rounds it. The keyboard shows digits.
    NUMERIC = {
      integer: { type: "text", inputmode: "numeric", pattern: "[0-9]*", autocomplete: "off" },
      decimal: { type: "text", inputmode: "decimal", pattern: "[0-9]*[.,]?[0-9]*", autocomplete: "off" }
    }.freeze
  end

  module InputHelper
    # A text field. numeric: :integer or :decimal is a number typed as text with the digit keyboard.
    # type: :otp is a one-time code, centred in even, spaced digits. icon: draws a leading icon; leading: and trailing: put text or
    # markup inside the field, such as a currency symbol, a unit or a clear button. With any of the
    # three the field is a span around the input: class: and the other attributes still reach the
    # <input>, wrapper_attributes: go to the span, and hidden: moves to it.
    def lc_input(name: nil, value: nil, type: :text, size: :md, variant: :outline, numeric: nil, icon: nil, leading: nil, trailing: nil, wrapper_attributes: {}, **attributes)
      type = lc_option!(:type, type, Input::TYPES)
      kit = { size: size, variant: variant, numeric: numeric, icon: icon, leading: leading, trailing: trailing, wrapper_attributes: wrapper_attributes }
      lc_input_control(type, { name: name, value: value }.merge(attributes), **kit) { |input| tag.input(**input) }
    end

    private
      # The field around an <input> that the block renders from the attributes it is given. Shared
      # with Lostcoords::Ui::FormBuilder, whose inputs come from Rails.
      def lc_input_control(type, attributes, size: :md, variant: :outline, numeric: nil, icon: nil, leading: nil, trailing: nil, wrapper_attributes: {})
        size = lc_option!(:size, size, Button::SIZES)
        variant = lc_option!(:variant, variant, Input::VARIANTS)
        raise ArgumentError, "numeric: types a number as text; drop type:" if numeric && type != :text
        raise ArgumentError, "pass icon: or leading:, not both" if icon && leading

        preset = numeric ? Input::NUMERIC.fetch(lc_option!(:numeric, numeric, Input::NUMERIC.keys)) : Input::TYPE_DEFAULTS.fetch(type, {})
        leading = lc_icon(icon) if icon
        grouped = leading.present? || trailing.present?
        raise ArgumentError, "a :plain input has no field to hold an icon, leading: or trailing:" if grouped && variant == :plain

        look = lc_class((grouped ? "lc-input-group" : "lc-input"), variant, (size unless variant == :plain), (:otp if type == :otp))
        attributes = lc_attributes({ type: type, data: { slot: "input" } }.merge(preset), attributes)
        return yield(lc_attributes({ class: look }, attributes)) unless grouped

        wrapper = lc_attributes({ class: look, hidden: attributes.delete(:hidden), data: { slot: "input-group" } }, wrapper_attributes)
        tag.span(**wrapper) do
          safe_join([
            (tag.span(leading, data: { slot: "input-leading" }) if leading.present?),
            yield(attributes),
            (tag.span(trailing, data: { slot: "input-trailing" }) if trailing.present?)
          ].compact)
        end
      end
  end
end
