module Lostcoords::Ui
  module Textarea
    extend Component
    component classes: %w[lc-textarea lc-textarea--autogrow], slots: %w[textarea], controllers: %w[lc-char-count], attributes: %w[data-lc-autofocus]
    element :textarea
    argument :content, "Its text; or pass value: or a block"
    option :name, "The form field's name"
    option :value, "The text, instead of content or a block"
    flag :autogrow, "Grows with its text"
    option :focus_on_load, "As on lc_input", [ true, :initial ], default: nil
    aria "aria-describedby", "With char_count:, names the counter under the field, read as the field takes focus"
    flag :char_count, "Shows how many characters it holds under the field, out of its maxlength: when it has one, and describes the field to a screen reader as it takes focus. The counter's span takes class: and the rest in place of the textarea"
  end

  module TextareaHelper
    # The text is content, value: or a block.
    def lc_textarea(content = nil, **options, &block)
      Textarea.parse(options) => [ { name:, value:, autogrow:, char_count:, focus_on_load: }, attributes ]
      raise ArgumentError, "pass the text as content or value:, not both" if content && value

      text = block ? capture(&block) : (content || value)
      control = { name: name, class: lc_class("lc-textarea", (:autogrow if autogrow)), data: { slot: "textarea", lc_autofocus: lc_autofocus_mark(focus_on_load) } }
      return tag.textarea(text, **lc_attributes(control, attributes)) unless char_count

      box, own = lc_control_attributes(attributes, :textarea)
      counted = lc_char_count_control(lc_attributes(control, own))
      lc_char_counted(counted[:output], tag.textarea(text, **counted[:control]), box, text, counted[:control][:maxlength])
    end
  end
end
