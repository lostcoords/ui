require_relative "button_helper"

module Lostcoords::Ui
  module Input
    extend Component
    component classes: %w[lc-input lc-input--filled lc-input--lg lc-input--otp lc-input--plain lc-input--sm lc-char-count lc-input-format lc-input-group lc-input-group--filled lc-input-group--lg lc-input-group--otp lc-input-group--sm],
      slots: %w[char-count char-count-output input input-format input-format-output input-group input-leading input-trailing], controllers: %w[lc-char-count lc-date-format], attributes: %w[data-lc-autofocus], variables: %w[--lc-field-edge --lc-field-font-size]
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
    flag :char_count, "Shows how many characters it holds under the field, out of its maxlength: when it has one, and describes the field to a screen reader as it takes focus. The counter's span takes class: and the rest in place of the input"
    option :focus_on_load, "Focuses it as the page arrives, but not on a phone or tablet, where the keyboard would open on every page, which the autofocus attribute does; :initial only when the browser loaded the page, not for a Turbo visit", [ true, :initial ], default: nil
    option :input_attributes, "Attributes for the <input> beyond its id, aria: and its own (placeholder:, autocomplete:, required:), which reach it as keywords, such as its data:. class: and the rest land on the outer element: the input, or the span around it with icon:, leading:, trailing: or format:", default: {}
    removed :wrapper_attributes, "class: and the span's other attributes go on lc_input itself; input_attributes: always reaches the <input>", "0.24.0"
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
    FIELD = %i[size variant numeric icon leading trailing format char_count focus_on_load input_attributes].freeze
    aria "aria-describedby", "With format:, names the <output> under the field that writes the date out in the page's language"
  end

  module InputHelper
    # A text field. class: lands on its outer element: the <input>, or the span around it with
    # icon:, leading:, trailing: or format:; the input's own attributes, id: and aria: always reach
    # the <input> (Control).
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
      # count_value: is the value to count on the server where the caller knows it and the control
      # doesn't carry it (the form builder's, which Rails renders).
      def lc_input_control(type, attributes, count_value: nil, **field)
        Input.parse(field) => [ { size:, variant:, numeric:, icon:, leading:, trailing:, format:, char_count:, focus_on_load:, input_attributes: }, _ ]
        raise ArgumentError, "numeric: types a number as text; drop type:" if numeric && type != :text
        raise ArgumentError, "pass icon: or leading:, not both" if icon && leading
        raise ArgumentError, "format: writes out a date or time; type: is #{type}" if format && !Input::FORMATTED.include?(type)
        raise ArgumentError, "pass format: or char_count:, not both" if format && char_count

        preset = numeric ? Input::NUMERIC.fetch(numeric) : Input::TYPE_DEFAULTS.fetch(type, {})
        leading = lc_icon(icon) if icon
        grouped = leading.present? || trailing.present?
        raise ArgumentError, "a :plain input has no field to hold an icon, leading: or trailing:" if grouped && variant == :plain

        look = lc_class((grouped ? "lc-input-group" : "lc-input"), variant, (size unless variant == :plain), (:otp if type == :otp))
        box, control = lc_control_attributes(attributes, :input, input_attributes)
        control = lc_attributes({ type: type, data: { slot: "input", lc_autofocus: lc_autofocus_mark(focus_on_load) } }.merge(preset), control)
        output = lc_input_output_id(control) if format
        control = lc_attributes(control, { aria: { describedby: output }, data: { lc_date_format_target: "input" } }) if format
        counted = lc_char_count_control(control) if char_count
        control = counted[:control] if char_count
        # The outer element takes box: the format: or char_count: span, else the group's span, else the input.
        outer = format || char_count ? {} : box
        field = if grouped
          tag.span(**lc_attributes({ class: look, data: { slot: "input-group" } }, outer)) do
            safe_join([
              (tag.span(leading, data: { slot: "input-leading" }) if leading.present?),
              yield(control),
              (tag.span(trailing, data: { slot: "input-trailing" }) if trailing.present?)
            ].compact)
          end
        else
          yield(lc_attributes(lc_attributes({ class: look }, outer), control))
        end
        return lc_input_formatted(type, format, output, field, box) if format

        char_count ? lc_char_counted(counted[:output], field, box, count_value || control[:value], control[:maxlength]) : field
      end

      # data-lc-autofocus: "" for true, "initial" for :initial; helpers/autofocus reads it.
      def lc_autofocus_mark(focus_on_load)
        focus_on_load == :initial ? "initial" : ("" if focus_on_load)
      end

      # The control's attributes for a field with a counter: the counter's id described by, and
      # the controller's target. The id is the control's, else its name's, else random.
      def lc_char_count_control(control)
        base = control[:id] || control[:name]&.to_s&.gsub(/\]\[|[^-\w]/, "_")&.sub(/_+\z/, "").presence || "lc-field-#{SecureRandom.alphanumeric(8)}"
        output = "#{base}-count"
        { output: output, control: lc_attributes(control, { aria: { describedby: output }, data: { lc_char_count_target: "input" } }) }
      end

      # A field with its count under it, the characters it holds out of its maxlength. The server
      # writes it where the value is known, so no empty counter shows before the script runs;
      # lc-char-count writes it on connect and as the value changes. Characters are counted as the
      # browser's maxlength counts them: UTF-16 units, a line break as one.
      def lc_char_counted(output, field, box, value = nil, maxlength = nil)
        action = "input->lc-char-count#render change->lc-char-count#render turbo:morph@document->lc-char-count#render"
        tag.span(**lc_attributes({ class: "lc-char-count", data: { slot: "char-count", controller: "lc-char-count", action: action } }, box)) do
          field + tag.output(lc_char_count_text(value, maxlength), id: output, data: { slot: "char-count-output", lc_char_count_target: "output" })
        end
      end

      def lc_char_count_text(value, maxlength)
        count = value.to_s.gsub("\r\n", "\n").encode("UTF-16LE").bytesize / 2
        maxlength.present? ? "#{count} / #{maxlength}" : count.to_s
      end

      # The id of the <output> under a format: field: the input's id, else its name, so a page
      # renders the same each time.
      def lc_input_output_id(control)
        base = control[:id] || control[:name]&.to_s&.gsub(/\]\[|[^-\w]/, "_")&.sub(/_+\z/, "").presence || "lc-input-#{SecureRandom.alphanumeric(8)}"
        "#{base}-format"
      end

      # A field with its value written out under it, which describes it. lc-date-format writes it in
      # the browser (Intl.DateTimeFormat), on connect, as the value changes and after a morph puts
      # the server's empty one back.
      def lc_input_formatted(type, format, output, field, box)
        values = { lc_date_format_type_value: type, lc_date_format_style_value: format, lc_date_format_locale_value: I18n.locale.to_s }
        action = "input->lc-date-format#render change->lc-date-format#render turbo:morph@document->lc-date-format#render"
        root = { class: "lc-input-format", data: { slot: "input-format", controller: "lc-date-format", action: action, **values } }
        tag.span(**lc_attributes(root, box)) do
          field + tag.output(id: output, data: { slot: "input-format-output", lc_date_format_target: "output" })
        end
      end
  end
end
