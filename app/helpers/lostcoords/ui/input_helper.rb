require_relative "button_helper"

module Lostcoords::Ui
  module Input
    extend Component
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
        control = lc_attributes(control, { aria: { describedby: output } }) if format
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
        { output: output, control: lc_attributes(control, { aria: { describedby: output } }) }
      end

      # A field with its count under it, the characters it holds out of its maxlength. The server
      # writes it where the value is known, so no empty counter shows before the script runs;
      # lc-char-count writes it on connect and as the value changes. Characters are counted as the
      # a person sees them, as graphemes (an emoji, or 𠮷, is one; the browser's maxlength counts
      # it as two and Rails' length validation as one or more), a line break as one.
      def lc_char_counted(output, field, box, value = nil, maxlength = nil)
        tag.span(**lc_attributes({ class: "lc-char-count", data: { slot: "char-count", controller: "lc-char-count" } }, box)) do
          field + tag.output(lc_char_count_text(value, maxlength), id: output, data: { slot: "char-count-output" })
        end
      end

      def lc_char_count_text(value, maxlength)
        count = value.to_s.gsub("\r\n", "\n").grapheme_clusters.length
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
        values = { lc_date_format_type: type, lc_date_format_style: format, lc_date_format_locale: I18n.locale.to_s }
        root = { class: "lc-input-format", data: { slot: "input-format", controller: "lc-date-format", **values } }
        tag.span(**lc_attributes(root, box)) do
          field + tag.output(id: output, data: { slot: "input-format-output" })
        end
      end
  end
end
