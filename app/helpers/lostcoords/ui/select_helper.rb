module Lostcoords::Ui
  module Select
    extend Component
    component classes: %w[lc-select lc-select--lg lc-select--list lc-select--sm lc-select-group], slots: %w[select select-group select-wrapper]
    element :select
    argument :choices, "The options, as for options_for_select; or a block renders the <option>s"
    option :name, "The form field's name"
    option :selected, "The chosen value, among choices"
    option :prompt, "A first option with no value, such as \"Choose a plan\""
    option :include_blank, "true adds an empty first option; a string names it", default: false
    option :size, "The control's size; an integer is the number of rows, which makes a list", [ :sm, :md, :lg, Integer ], default: :md
    option :wrapper_attributes, "Attributes for the span that draws the chevron; hidden: moves to it", default: {}
  end

  module SelectHelper
    # A native select, outlined like lc_input, in a span that draws its chevron. choices are what
    # options_for_select takes, or a block renders the <option>s. A multiple or sized select is a
    # list: no chevron and no fixed height. class: and the other attributes reach the <select>.
    def lc_select(choices = nil, **options, &block)
      Select.parse(options) => [ { name:, selected:, prompt:, include_blank:, size:, wrapper_attributes: }, attributes ]
      attributes[:size], size = size, :md if size.is_a?(Integer)
      content = block ? capture(&block) : options_for_select(choices || [], selected)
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
