require_relative "button_helper"

module Lostcoords::Ui
  module Input
    extend Component
    component classes: %w[lc-input lc-input--filled lc-input--lg lc-input--otp lc-input--plain lc-input--sm lc-input-format lc-input-group lc-input-group--filled lc-input-group--lg lc-input-group--otp lc-input-group--sm],
      slots: %w[input input-format input-format-output input-group input-leading input-trailing], controllers: %w[lc-date-format]
    element :input
    option :name, "The form field's name"
    option :value, "Its value; a Date or Time is written the way type: :date, :time, :datetime-local, :month or :week reads it, and so are min: and max:"
    option :type, "The input type, with its keyboard and autofill defaults; otp is a one-time code in even, spaced digits", %i[text search email password tel url number date time datetime-local month week otp]
    option :size, "Height and padding", Button.values(:size), default: :md
    option :variant, "outline; filled is a pill with no edge, for search in a picker or sheet; plain is text alone, for a row that draws the focus ring", %i[outline filled plain]
    option :numeric, "A number typed as text with the digit keyboard, so nothing spins, scrolls or rounds it", %i[integer decimal], default: nil
    option :icon, "A leading Heroicon"
    option :leading, "Text or markup inside the field's start, such as a currency symbol"
    option :trailing, "Text or markup inside the field's end, such as a unit or a clear button"
    option :format, "Writes a date or time field's value out under it in the page's locale (I18n.locale) as it changes, as Intl.DateTimeFormat's dateStyle: long is 2026年12月10日 in Japanese", %i[short medium long full], default: nil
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
    # How each date and time type writes a Date or Time (HTML's own formats). format: takes the four
    # whose value reads as one date or time.
    DATE_VALUES = { date: "%Y-%m-%d", month: "%Y-%m", week: "%G-W%V", time: "%H:%M", "datetime-local": "%Y-%m-%dT%H:%M" }.freeze
    FORMATTED = %i[date month time datetime-local].freeze
    # The options that shape the field around an input, which the form builder takes too.
    FIELD = %i[size variant numeric icon leading trailing format wrapper_attributes].freeze
    aria "aria-describedby", "With format:, names the <output> under the field that writes the date out in the page's language"
  end

  module InputHelper
    # A text field. class: and the other attributes reach the <input>.
    def lc_input(**options)
      Input.parse(options) => [ { name:, value:, type: } => field, attributes ]
      if (pattern = Input::DATE_VALUES[type])
        value, *limits = [ value, attributes[:min], attributes[:max] ].map { |given| given.respond_to?(:strftime) ? given.strftime(pattern) : given }
        attributes = attributes.merge(%i[min max].zip(limits).to_h.compact)
      end
      lc_input_control(type, { name: name, value: value }.merge(attributes), **field.slice(*Input::FIELD)) { |input| tag.input(**input) }
    end

    private
      # The field around an <input> that the block renders from the attributes it is given. Shared
      # with Lostcoords::Ui::FormBuilder, whose inputs come from Rails.
      def lc_input_control(type, attributes, **field)
        Input.parse(field) => [ { size:, variant:, numeric:, icon:, leading:, trailing:, format:, wrapper_attributes: }, _ ]
        raise ArgumentError, "numeric: types a number as text; drop type:" if numeric && type != :text
        raise ArgumentError, "pass icon: or leading:, not both" if icon && leading
        raise ArgumentError, "format: writes out a date or time; type: is #{type}" if format && !Input::FORMATTED.include?(type)
        return lc_input_formatted(type, format, attributes) { |control| lc_input_control(type, control, **field.except(:format)) { |input| yield(input) } } if format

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

      # A field with its value written out under it, which describes it. The output's id follows the
      # input's id, else its name, so a page renders the same each time. lc-date-format writes it in
      # the browser (Intl.DateTimeFormat), on connect, as the value changes and after a morph puts
      # the server's empty one back.
      def lc_input_formatted(type, format, attributes)
        base = attributes[:id] || attributes[:name]&.to_s&.gsub(/\]\[|[^-\w]/, "_")&.sub(/_+\z/, "").presence || "lc-input-#{SecureRandom.alphanumeric(8)}"
        output = "#{base}-format"
        control = lc_attributes(attributes.except(:hidden), { aria: { describedby: output }, data: { lc_date_format_target: "input" } })
        values = { lc_date_format_type_value: type, lc_date_format_style_value: format, lc_date_format_locale_value: I18n.locale.to_s }
        action = "input->lc-date-format#render change->lc-date-format#render turbo:morph@document->lc-date-format#render"
        tag.span(class: "lc-input-format", hidden: attributes[:hidden], data: { slot: "input-format", controller: "lc-date-format", action: action, **values }) do
          yield(control) + tag.output(id: output, data: { slot: "input-format-output", lc_date_format_target: "output" })
        end
      end
  end
end
