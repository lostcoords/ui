module Lostcoords::Ui
  module Textarea
    extend Component
    component classes: %w[lc-textarea lc-textarea--autogrow], slots: %w[textarea]
    element :textarea
    argument :content, "Its text; or pass value: or a block"
    option :name, "The form field's name"
    option :value, "The text, instead of content or a block"
    flag :autogrow, "Grows with its text"
  end

  module TextareaHelper
    # The text is content, value: or a block.
    def lc_textarea(content = nil, **options, &block)
      Textarea.parse(options) => [ { name:, value:, autogrow: }, attributes ]
      raise ArgumentError, "pass the text as content or value:, not both" if content && value

      text = block ? capture(&block) : (content || value)
      tag.textarea(text, **lc_attributes({ name: name, class: lc_class("lc-textarea", (:autogrow if autogrow)), data: { slot: "textarea" } }, attributes))
    end
  end
end
