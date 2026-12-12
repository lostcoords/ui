require_relative "button_helper"

module Lostcoords::Ui
  module Combobox
    extend Component
    component classes: %w[lc-combobox lc-combobox-chip lc-combobox-field lc-combobox-field--lg lc-combobox-field--sm lc-combobox-panel],
      slots: %w[combobox combobox-chip combobox-chip-label combobox-chip-remove combobox-chips combobox-empty combobox-fallback combobox-field combobox-listbox
        combobox-results combobox-spinner combobox-status combobox-toggle combobox-value],
      controllers: %w[lc-combobox]
    event "lc-combobox:change", "A choice is made or removed; the field holds it already", detail: { value: "The chosen value (single choice)", label: "Its label (single choice)", values: "Every chosen value (multiple choice)", option: "The option element, or null", data: "The option's own data-* attributes" }
    element :div, :input
    option :id, "The text field's id; its listbox, panel and results frame take it as their prefix", required: true
    option :name, "The form field's name, which the chosen option's value is sent under; multiple: adds []"
    option :label, "Names the field and its options; inside lc_field, with the field's id, the field's label does"
    option :choices, "Options filtered in the browser: strings, [label, value], or [label, value, { detail:, keywords:, leading:, data: }], where data: and other attributes reach the option. Without JavaScript they are a native select"
    option :src, "The URL the field loads its options from as the person types, with the text in param:, answered with lc_combobox_results"
    option :param, "The text's query parameter", default: "q"
    option :value, "The chosen value, or a list with multiple:. With src: the field can't look up its label: pass [label, value], or a list of them"
    option :placeholder, "The field's placeholder"
    flag :free_text, "Keeps text that matches no option, and sends it as the value"
    flag :multiple, "Chooses several, shown as chips that each remove"
    option :empty, "The note when nothing matches; %{query} stands for the text", default: -> { Support.t("lostcoords.ui.combobox.empty") }
    option :icon, "A leading Heroicon"
    option :size, "The field's height", Button.values(:size), default: :md
    option :input_attributes, "Attributes for the text field beyond its aria: and its own (required:, disabled:, autofocus:), which reach it as keywords, such as its data:; class: and the rest place the root", default: {}
    removed :wrapper_attributes, "class: and the root's other attributes go on lc_combobox itself; input_attributes: takes the text field's", "0.24.0"
    pattern "combobox"
    key "ArrowDown", "Opens the list, or marks the next option"
    key "ArrowUp", "Opens the list, or marks the previous option"
    key %w[Home End], "Marks the first or the last option while the list is open"
    key "Enter", "Chooses the marked option"
    key "Escape", "Closes the list; with the list closed, clears the field"
    key "Tab", "Closes the list without choosing and moves on"
    key "Backspace", "In an empty field of a multiple: combobox, removes the last chosen value"
    aria "role=combobox", "The text field, with aria-autocomplete=list, aria-expanded while the list is open and aria-controls naming it"
    aria "aria-activedescendant", "On the field, the marked option: focus stays in the field while the arrows move"
    aria "role=listbox", "The list of options, aria-busy while results load from src:"
    aria "role=option", "Each option, aria-selected while it is chosen"
    aria "role=status", "Reads out how many options match"
  end

  module ComboboxOption
    extend Component
    component classes: %w[lc-combobox-option], slots: %w[combobox-option combobox-option-check combobox-option-detail combobox-option-label combobox-option-leading combobox-option-text],
      attributes: %w[data-lc-combobox-keywords]
    element :div
    argument :label, "Its text, which the field shows once it is chosen"
    argument :value, "What the form sends; the label by default"
    option :detail, "A line under the label"
    option :keywords, "Words the browser filter matches without showing them"
    option :leading, "Content before the label, such as an avatar, hidden from assistive technology so the label stays the name"
    flag :selected, "Marks it chosen (aria-selected); lc_combobox marks the options its value names itself"
  end

  module ComboboxResults
    extend Component
    component slots: %w[combobox-results]
    element :"turbo-frame"
    argument :block, "The lc_combobox_option rows that match the request's text; none shows the empty note"
    option :id, "The combobox's id; by default the frame the request names in its Turbo-Frame header"
  end

  module ComboboxHelper
    # A text field that suggests options as the person types: the ARIA combobox with a listbox
    # popup. Options come from choices:, filtered in the browser, or from src:, which the field loads
    # into a Turbo frame with the text in param: as the person pauses typing, and which answers with
    # lc_combobox_results. The chosen option's value goes into a hidden input under name:, and the
    # field shows its label. class: places the root; aria: and the text field's own attributes reach
    # the field (Control), so lc_field's `**field` splats into it. With name:, the root's data-lc-value lists the values it rendered,
    # so unsaved changes counts a choice and a draft brings it back.
    #
    # Without JavaScript, choices: are a native select and src: is a text field that sends what is
    # typed under name:.
    def lc_combobox(**options)
      Combobox.parse(options) => [ { id:, name:, label:, choices:, src:, param:, value:, placeholder:, free_text:, multiple:, empty:, icon:, size:, input_attributes: }, attributes ]
      lc_label!(id, :id)
      box, attributes = lc_control_attributes(attributes, :input, input_attributes)
      raise ArgumentError, "lc_combobox takes choices: or src:, not both" if choices && src
      raise ArgumentError, "lc_combobox needs choices: or src:" if choices.nil? && src.blank?

      field = @_lc_field if @_lc_field && id.to_s == @_lc_field[:id]
      lc_label!(label, :label) unless field
      name = "#{name}[]" if multiple && name && !name.to_s.end_with?("[]")
      options = choices && lc_combobox_choices(choices)
      chosen = lc_combobox_chosen(value, options, multiple)
      named = field ? { labelledby: field[:label_id] } : { label: label }

      root = { slot: "combobox", controller: "lc-combobox", action: "focusout->lc-combobox#leave turbo:before-cache@document->lc-combobox#reset",
        lc_combobox_src_value: src.presence, lc_combobox_param_value: param, lc_combobox_free_text_value: free_text, lc_combobox_multiple_value: multiple,
        lc_combobox_empty_value: empty, lc_combobox_error_value: lc_t("lostcoords.ui.combobox.error"),
        lc_combobox_one_value: lc_t("lostcoords.ui.combobox.results.one", count: "%{count}"), lc_combobox_other_value: lc_t("lostcoords.ui.combobox.results.other", count: "%{count}"),
        lc_value: (chosen.map(&:last).to_json if name) }
      content = safe_join([
        (lc_combobox_fallback(id, name, options, chosen, multiple, named, attributes) if options),
        lc_combobox_field(id, name, src, chosen, placeholder, multiple, icon, size, attributes, (label unless field), hidden: !options.nil?),
        (tag.input(type: "hidden", name: name, value: chosen.first&.last, disabled: true, data: { slot: "combobox-value", lc_combobox_target: "value", lc_label: chosen.first&.first }) unless multiple),
        (tag.input(type: "hidden", name: name, value: "", data: { slot: "combobox-value" }) if multiple && name),
        (lc_combobox_chip_template(name) if multiple),
        lc_combobox_panel(id, options, chosen, multiple, named),
        tag.p(class: "lc-sr-only", role: "status", aria: { atomic: true }, data: { slot: "combobox-status", lc_combobox_target: "status" })
      ].compact)
      tag.div(content, **lc_attributes({ class: "lc-combobox" }, box, { data: root }))
    end

    # One option: its label, an optional line of detail and leading content, and a check while it is
    # chosen. lc_combobox renders these from choices:, and the server renders them in
    # lc_combobox_results.
    def lc_combobox_option(label, value = label, **options)
      ComboboxOption.parse(options) => [ { detail:, keywords:, leading:, selected: }, attributes ]
      lc_label!(label, :label)
      body = safe_join([
        (tag.span(leading, aria: { hidden: true }, data: { slot: "combobox-option-leading" }) if leading),
        tag.span(safe_join([ tag.span(label, data: { slot: "combobox-option-label" }), (tag.span(detail, data: { slot: "combobox-option-detail" }) if detail.present?) ].compact), data: { slot: "combobox-option-text" }),
        lc_icon("check", variant: :mini, data: { slot: "combobox-option-check" })
      ].compact)
      defaults = { class: "lc-combobox-option", data: { slot: "combobox-option", value: value.to_s, lc_combobox_keywords: keywords.presence } }
      tag.div(body, **lc_attributes(defaults, attributes, { role: "option", aria: { selected: selected ? "true" : "false" } }))
    end

    # The answer to a combobox's request: its options in the Turbo frame the field loads. The frame
    # is the one the request names, or id:'s. Render it alone (layout: false is enough), with the
    # options that match params[:q]; with none, the field says nothing matched.
    #
    #   <%= lc_combobox_results do %>
    #     <% @cafes.each do |cafe| %><%= lc_combobox_option cafe.name, cafe.id, detail: cafe.area %><% end %>
    #   <% end %>
    def lc_combobox_results(**options, &block)
      ComboboxResults.parse(options) => [ { id: }, attributes ]
      frame = id ? "#{id}-results" : (request.headers["Turbo-Frame"] if respond_to?(:request) && request)
      raise ArgumentError, "lc_combobox_results needs id: outside a Turbo frame request" if frame.blank?

      content_tag("turbo-frame", (capture(&block) if block), **lc_attributes({ data: { slot: "combobox-results" } }, attributes, { id: frame }))
    end

    private
      # [label, value, option options] for each choice, as options_for_select reads them.
      def lc_combobox_choices(choices)
        choices.map do |choice|
          label, value, extra = Array(choice)
          [ label.to_s, (value.nil? ? label : value).to_s, extra || {} ]
        end
      end

      # The chosen [label, value] pairs. choices: name their labels; src: is given them.
      def lc_combobox_chosen(value, options, multiple)
        return [] if value.nil? || value == ""

        if options
          values = (multiple ? Array(value) : [ value ]).map(&:to_s)
          return options.select { |_, option_value, _| values.include?(option_value) }.map { |label, option_value, _| [ label, option_value ] }
        end
        pairs = multiple ? Array(value) : [ value ]
        pairs.map do |pair|
          raise ArgumentError, "with src: value: is [label, value]#{', or a list of them' if multiple}" unless pair.is_a?(Array) && pair.size == 2

          pair.map(&:to_s)
        end
      end

      # Without JavaScript the choices are a native select, named as the field is; lc-combobox
      # disables and hides it.
      def lc_combobox_fallback(id, name, options, chosen, multiple, named, attributes)
        aria = lc_normalize_attributes(attributes).fetch(:aria, {}).slice(:describedby, :invalid, :required)
        rows = options_for_select(options.map { |label, value, _| [ label, value ] }, chosen.map(&:last))
        blank = tag.option("", value: "", label: " ") unless multiple
        select = tag.select(safe_join([ blank, rows ].compact), id: "#{id}-select", name: name, multiple: multiple, required: attributes[:required], disabled: attributes[:disabled],
          aria: aria.merge(named), data: { slot: "select" })
        tag.span(select, class: lc_class("lc-select", (:list if multiple)), data: { slot: "combobox-fallback", lc_combobox_target: "fallback" })
      end

      # The field: chips for a multiple choice, the text input and what marks it as a list. With
      # choices: it is hidden until lc-combobox has hidden the select. With src: the input sends its
      # text under name: until lc-combobox moves the name to the hidden value.
      def lc_combobox_field(id, name, src, chosen, placeholder, multiple, icon, size, attributes, label, hidden:)
        text = chosen.first&.first unless multiple
        input = lc_attributes({ type: "text", name: (name if src.present?), value: text, placeholder: placeholder, autocomplete: "off", autocapitalize: "off", spellcheck: false, data: { slot: "input" } }, attributes,
          { id: id, role: "combobox", aria: { label: label, autocomplete: "list", expanded: false, controls: "#{id}-listbox" },
            data: { lc_combobox_target: "input", action: "input->lc-combobox#input compositionend->lc-combobox#input keydown->lc-combobox#keydown click->lc-combobox#show" } })
        chips = tag.ul(safe_join(chosen.map { |label, value| lc_combobox_chip(name, label, value, disabled: src.blank?) }), data: { slot: "combobox-chips", lc_combobox_target: "chips" }) if multiple
        trailing = src.present? ? lc_spinner(size: :sm, label: nil, data: { slot: "combobox-spinner" }) : lc_icon("chevron-up-down", variant: :mini, data: { slot: "combobox-toggle" })
        look = lc_class("lc-combobox-field", (size unless size == :md))
        tag.span(safe_join([ (lc_icon(icon, data: { slot: "input-leading" }) if icon), chips, tag.input(**input), trailing ].compact),
          class: "lc-input-group #{look}", hidden: hidden, data: { slot: "combobox-field", lc_combobox_target: "field" })
      end

      # A chosen value of a multiple combobox: its label, a button that removes it, and the hidden
      # input that sends it.
      def lc_combobox_chip(name, label, value, disabled: false)
        remove = tag.button(lc_icon("x-mark", variant: :micro), type: "button", aria: { label: lc_t("lostcoords.ui.combobox.remove", label: label) },
          data: { slot: "combobox-chip-remove", action: "lc-combobox#remove" })
        tag.li(safe_join([ tag.span(label, data: { slot: "combobox-chip-label" }), remove, tag.input(type: "hidden", name: name, value: value, disabled: (true if disabled), data: { lc_label: label }) ]),
          class: "lc-combobox-chip", data: { slot: "combobox-chip", value: value })
      end

      # The chip lc-combobox copies for each choice; %{label} stands for the chosen label.
      def lc_combobox_chip_template(name)
        tag.template(lc_combobox_chip(name, "%{label}", ""), data: { lc_combobox_target: "chip" })
      end

      # The popup: a listbox in a top-layer panel placed under the field, and the note for no
      # options or a failed load. With src: the options arrive in a Turbo frame inside the listbox.
      def lc_combobox_panel(id, options, chosen, multiple, named)
        values = chosen.map(&:last)
        rows = if options
          safe_join(options.map { |label, value, extra| lc_combobox_option(label, value, **extra.symbolize_keys, selected: values.include?(value)) })
        else
          content_tag("turbo-frame", nil, id: "#{id}-results", data: { slot: "combobox-results", lc_combobox_target: "results",
            action: "turbo:before-fetch-response->lc-combobox#response turbo:fetch-request-error->lc-combobox#requestFailed turbo:frame-missing->lc-combobox#missing turbo:frame-load->lc-combobox#arrived lc-request:failed->lc-combobox#keepToastAway" })
        end
        listbox = tag.div(rows, id: "#{id}-listbox", role: "listbox", aria: named.merge(multiselectable: (true if multiple)),
          data: { slot: "combobox-listbox", lc_combobox_target: "listbox", action: "click->lc-combobox#choose" })
        note = tag.p(hidden: true, data: { slot: "combobox-empty", lc_combobox_target: "empty" })
        tag.div(listbox + note, id: "#{id}-panel", popover: "manual", class: "lc-panel lc-combobox-panel #{lc_glass_classes(:menu)}", data: { side: "bottom", align: "start", lc_combobox_target: "panel", action: "mousedown->lc-combobox#hold" })
      end
  end
end
