module Lostcoords::Ui
  module Textarea
    extend Component
  end

  module TextareaHelper
    # The text is content, value: or a block.
    def lc_textarea(content = nil, **options, &block)
      Textarea.parse(options) => [ { name:, value:, autogrow:, char_count:, focus_on_load: }, attributes ]
      raise ArgumentError, "pass the text as content or value:, not both" if (content || block) && value

      text = block ? capture(&block) : (content || value)
      control = { name: name, class: lc_class("lc-textarea", (:autogrow if autogrow)), data: { slot: "textarea", lc_autofocus: lc_autofocus_mark(focus_on_load) } }
      return tag.textarea(text, **lc_attributes(control, attributes)) unless char_count

      box, own = lc_control_attributes(attributes, :textarea)
      counted = lc_char_count_control(lc_attributes(control, own))
      lc_char_counted(counted[:output], tag.textarea(text, **counted[:control]), box, text, counted[:control][:maxlength])
    end
  end
end
