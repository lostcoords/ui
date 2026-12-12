module Lostcoords::Ui
  module Select
    extend Component
    component classes: %w[lc-select lc-select--lg lc-select--list lc-select--sm lc-select-group], slots: %w[select select-group select-wrapper]
    element :span, :select
    argument :choices, "The options, as for options_for_select; or a block renders the <option>s"
    option :name, "The form field's name"
    option :value, "The chosen value, among choices"
    option :prompt, "A first option with no value, such as \"Choose a plan\""
    option :include_blank, "true adds an empty first option; a string names it", default: false
    option :size, "The control's height", %i[sm md lg], default: :md
    option :input_attributes, "Attributes for the <select> beyond its id, aria: and its own (multiple:, disabled:, required:), which reach it as keywords, such as its data: or the rows of a list (size:); class: and the rest place the span", default: {}
    removed :selected, "use value:", "0.24.0"
    removed :wrapper_attributes, "class: and the span's other attributes go on lc_select itself; input_attributes: takes the <select>'s", "0.24.0"
  end

  module SelectHelper
    # A native select, outlined like lc_input, in a span that draws its chevron. choices are what
    # options_for_select takes, or a block renders the <option>s. A multiple or sized select is a
    # list: no chevron and no fixed height. class: places the span; the select's own attributes, id:
    # and aria: reach the <select> (Control).
    def lc_select(choices = nil, **options, &block)
      raise ArgumentError, "lc_select size: is its height, :sm, :md or :lg; the rows of a list are input_attributes: { size: #{options[:size]} }" if options[:size].is_a?(Integer)

      Select.parse(options) => [ { name:, value:, prompt:, include_blank:, size:, input_attributes: }, attributes ]
      content = block ? capture(&block) : options_for_select(choices || [], value)
      blank = tag.option((include_blank unless include_blank == true), value: "", label: (" " if include_blank == true)) if include_blank
      content = safe_join([ (tag.option(prompt, value: "") if prompt.present?), blank, content ].compact)
      box, control = lc_control_attributes(attributes, :select, input_attributes)
      lc_select_wrapper(size, box, lc_attributes({ name: name, data: { slot: "select" } }, control)) { |select| tag.select(content, **select) }
    end

    private
      # The span around a <select>, with box's attributes; it yields select, the <select>'s. Shared
      # with Lostcoords::Ui::FormBuilder, which renders its own <select>s.
      def lc_select_wrapper(size, box, select)
        list = select[:multiple] || select[:size].to_i > 1
        tag.span(yield(select), **lc_attributes({ class: lc_class("lc-select", size, (:list if list)), data: { slot: "select-wrapper" } }, box))
      end
  end
end
