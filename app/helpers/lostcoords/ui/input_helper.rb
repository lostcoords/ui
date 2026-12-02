require_relative "button_helper"

module Lostcoords::Ui
  module Input
    extend Component
    component classes: %w[lc-input lc-input--filled lc-input--lg lc-input--otp lc-input--plain lc-input--sm lc-input-group lc-input-group--filled lc-input-group--lg lc-input-group--otp lc-input-group--sm],
      slots: %w[input input-group input-leading input-trailing]
    option :name, "The form field's name"
    option :value, "Its value"
    option :type, "The input type, with its keyboard and autofill defaults; otp is a one-time code in even, spaced digits", %i[text search email password tel url number date time datetime-local month week otp]
    option :size, "Height and padding", Button.values(:size), default: :md
    option :variant, "outline; filled is a pill with no edge, for search in a picker or sheet; plain is text alone, for a row that draws the focus ring", %i[outline filled plain]
    option :numeric, "A number typed as text with the digit keyboard, so nothing spins, scrolls or rounds it", %i[integer decimal], default: nil
    option :icon, "A leading Heroicon"
    option :leading, "Text or markup inside the field's start, such as a currency symbol"
    option :trailing, "Text or markup inside the field's end, such as a unit or a clear button"
    option :wrapper_attributes, "With icon:, leading: or trailing: the field is a span around the input: these go to it, and hidden: moves to it", default: {}
    removed :plain, "use variant: :plain", "0.18.0"
    # What each type means for the keyboard and for autofill; a caller's attributes win.
    TYPE_DEFAULTS = {
      email: { autocapitalize: "none", spellcheck: false, autocomplete: "email" },
      tel: { autocomplete: "tel" },
      url: { autocapitalize: "none", spellcheck: false },
      otp: { type: "text", inputmode: "numeric", autocomplete: "one-time-code" }
    }.freeze
    NUMERIC = {
      integer: { type: "text", inputmode: "numeric", pattern: "[0-9]*", autocomplete: "off" },
      decimal: { type: "text", inputmode: "decimal", pattern: "[0-9]*[.,]?[0-9]*", autocomplete: "off" }
    }.freeze
    # The options that shape the field around an input, which the form builder takes too.
    FIELD = %i[size variant numeric icon leading trailing wrapper_attributes].freeze
  end

  module InputHelper
    # A text field. class: and the other attributes reach the <input>.
    def lc_input(**options)
      Input.parse(options) => [ { name:, value:, type: } => field, attributes ]
      lc_input_control(type, { name: name, value: value }.merge(attributes), **field.slice(*Input::FIELD)) { |input| tag.input(**input) }
    end

    private
      # The field around an <input> that the block renders from the attributes it is given. Shared
      # with Lostcoords::Ui::FormBuilder, whose inputs come from Rails.
      def lc_input_control(type, attributes, **field)
        Input.parse(field) => [ { size:, variant:, numeric:, icon:, leading:, trailing:, wrapper_attributes: }, _ ]
        raise ArgumentError, "numeric: types a number as text; drop type:" if numeric && type != :text
        raise ArgumentError, "pass icon: or leading:, not both" if icon && leading

        preset = numeric ? Input::NUMERIC.fetch(numeric) : Input::TYPE_DEFAULTS.fetch(type, {})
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
