module Lostcoords::Ui
  module SelectHelper
    # A native select, outlined like lc_input, in a span that draws its chevron. options is what
    # options_for_select takes, or a block renders the <option>s. prompt: is a first option with no
    # value ("Choose a plan"); include_blank: true adds an empty one, or a string names it. A
    # multiple or sized select is a list: no chevron and no fixed height (an integer size: is the
    # number of rows, a name the control's size). class: and the other
    # attributes reach the <select>; wrapper_attributes: go to the span, and hidden: moves to it.
    def lc_select(options = nil, name: nil, selected: nil, prompt: nil, include_blank: false, size: :md, wrapper_attributes: {}, **attributes, &block)
      attributes[:size], size = size, :md if size.is_a?(Integer)
      size = lc_option!(:size, size, Button::SIZES)
      content = block ? capture(&block) : options_for_select(options || [], selected)
      blank = tag.option((include_blank unless include_blank == true), value: "", label: (" " if include_blank == true)) if include_blank
      content = safe_join([ (tag.option(prompt, value: "") if prompt.present?), blank, content ].compact)
      attributes = lc_attributes({ name: name, data: { slot: "select" } }, attributes)
      lc_select_wrapper(size, attributes, wrapper_attributes) { |select| tag.select(content, **select) }
    end

    private
      # Shared with Lostcoords::Ui::FormBuilder, which renders its own <select>s.
      # It yields the <select>'s attributes: hidden: has moved to the span.
      def lc_select_wrapper(size, attributes, wrapper_attributes = {})
        list = attributes[:multiple] || attributes[:size].to_i > 1
        defaults = { class: lc_class("lc-select", size, (:list if list)), hidden: attributes[:hidden], data: { slot: "select-wrapper" } }
        tag.span(yield(attributes.except(:hidden)), **lc_attributes(defaults, wrapper_attributes))
      end
  end
end
