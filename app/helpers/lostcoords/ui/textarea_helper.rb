module Lostcoords::Ui
  module TextareaHelper
    # The text is content, value: or a block. autogrow: true lets the field grow with its text.
    def lc_textarea(content = nil, name: nil, value: nil, autogrow: false, **attributes, &block)
      raise ArgumentError, "pass the text as content or value:, not both" if content && value

      text = block ? capture(&block) : (content || value)
      tag.textarea(text, **lc_attributes({ name: name, class: lc_class("lc-textarea", (:autogrow if autogrow)), data: { slot: "textarea" } }, attributes))
    end
  end
end
