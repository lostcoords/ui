module Lostcoords::Ui
  # Rails form builder that renders the kit's controls and connects model errors to them.
  #
  #   <%= lc_form_with model: @project do |form| %>
  #     <%= form.error_summary %>
  #     <%= form.field :name, hint: "Shown to members", required: true %>
  #     <%= form.field :email, as: :email_field %>
  #     <%= form.switch :public %>
  #     <%= form.submit %>
  #   <% end %>
  #
  # Every standard helper keeps its Rails signature and also takes the kit's options, which reach the
  # kit's renderer and never the HTML: on inputs variant:, numeric:, icon:, leading:, trailing:,
  # format:, char_count:, focus_on_load: and input_attributes:, and on inputs and selects size: (:sm, :md, :lg; the HTML size
  # attribute goes in input_attributes:). As on lc_input and lc_select, class: places the control's
  # outer element and its own attributes, id: and aria: reach it. A control whose attribute has
  # errors gets aria-invalid; while a request only validates (Lostcoords::Ui::Validation), only the
  # fields the person has changed show theirs.
  # Rails wraps an invalid control in <div class="field_with_errors">. The kit's controls show their
  # own errors, so inside an lc_form_with form the kit's CSS takes that div's box away.
  class FormBuilder < ActionView::Helpers::FormBuilder
    # Each input helper and the lc_input type whose keyboard and autofill defaults it takes.
    INPUTS = {
      text_field: :text, email_field: :email, password_field: :password, telephone_field: :tel, phone_field: :tel, url_field: :url,
      search_field: :search, number_field: :number, date_field: :date, time_field: :time, datetime_field: :"datetime-local",
      datetime_local_field: :"datetime-local", month_field: :month, week_field: :week
    }.freeze
    INPUT_OPTIONS = Input::FIELD - %i[size]
    # Rails' own options for a field's tag, which reach Rails and never the HTML.
    RAILS_OPTIONS = %i[namespace index include_hidden].freeze
    # Rails' own options for a select, as form.field passes them on.
    SELECT_OPTIONS = %i[include_blank prompt selected disabled].freeze
    BUTTON_OPTIONS = %i[variant tone size block].freeze
    FILE_DROP_OPTIONS = %i[title hint button icon max_bytes max_total max_edge preview].freeze
    AVATAR_UPLOAD_OPTIONS = %i[person src initials color avatar_attributes trigger label remove_confirm initials_from accept crop_size rotate size disabled input_attributes].freeze

    INPUTS.each do |helper, type|
      define_method(helper) do |method, options = {}|
        options = Input.refuse_removed!(options.to_h.symbolize_keys)
        kit = options.slice(*INPUT_OPTIONS).merge(size: control_size!(options))
        rails = options.slice(*RAILS_OPTIONS)
        attributes = invalid(method, options.except(*INPUT_OPTIONS, *RAILS_OPTIONS))
        # The counter's id starts from the field's, which Rails would set only after the kit has.
        attributes = { id: field_id(method) }.merge(attributes) if kit[:char_count]
        shown = options.fetch(:value) { object.public_send(method) if object.respond_to?(method) } if kit[:char_count]
        @template.send(:lc_input_control, type, attributes, count_value: shown, **kit) { |input| super(method, input.merge(rails)) }
      end
    end

    def text_area(method, options = {})
      options = options.to_h.symbolize_keys
      classes = @template.send(:lc_class, "lc-textarea", (:autogrow if options[:autogrow]))
      options = options.except(:autogrow)
      focus = @template.send(:lc_autofocus_mark, options.delete(:focus_on_load))
      more = { data: { lc_autofocus: focus } }
      return super(method, control(method, options.except(:char_count), "textarea", classes, more)) unless options.delete(:char_count)

      box, own = @template.send(:lc_control_attributes, { id: field_id(method) }.merge(options), :textarea)
      counted = @template.send(:lc_char_count_control, control(method, own, "textarea", classes, more))
      shown = options.fetch(:value) { object.public_send(method) if object.respond_to?(method) }
      @template.send(:lc_char_counted, counted[:output], super(method, counted[:control]), box, shown, counted[:control][:maxlength])
    end
    alias textarea text_area

    def select(method, choices = nil, options = {}, html_options = {}, &block)
      select_wrapper(method, html_options) { |html| super(method, choices, options, html, &block) }
    end

    def collection_select(method, collection, value_method, text_method, options = {}, html_options = {})
      select_wrapper(method, html_options) { |html| super(method, collection, value_method, text_method, options, html) }
    end

    def grouped_collection_select(method, collection, group_method, group_label_method, option_key_method, option_value_method, options = {}, html_options = {})
      select_wrapper(method, html_options) { |html| super(method, collection, group_method, group_label_method, option_key_method, option_value_method, options, html) }
    end

    def time_zone_select(method, priority_zones = nil, options = {}, html_options = {})
      select_wrapper(method, html_options) { |html| super(method, priority_zones, options, html) }
    end

    def weekday_select(method, options = {}, html_options = {})
      select_wrapper(method, html_options) { |html| super(method, options, html) }
    end

    # The date and time selects are several selects in a row; each keeps the browser's own arrow.
    %i[date_select time_select datetime_select].each do |helper|
      define_method(helper) do |method, options = {}, html_options = {}|
        @template.tag.span(super(method, options, invalid(method, html_options)), class: "lc-select-group", data: { slot: "select-group" })
      end
    end

    %i[range_field color_field].each do |helper|
      define_method(helper) do |method, options = {}|
        super(method, control(method, options, helper.to_s.dasherize, nil))
      end
    end

    # As Rails', and with max_bytes:, max_total: and max_edge: the file input checks and shrinks what
    # is picked, as lc_file_drop does: a file over a limit is left out with a message, and an image
    # is drawn again no larger than max_edge pixels on its longest side, which leaves out its EXIF.
    def file_field(method, options = {})
      options = options.to_h.symbolize_keys
      limits = options.extract!(:max_bytes, :max_total, :max_edge)
      wiring = (@template.send(:lc_file_drop_values, *limits.values_at(:max_bytes, :max_total, :max_edge)).merge(controller: "lc-file-drop", action: "input->lc-file-drop#hold change->lc-file-drop#pick") if limits.compact.any?)
      super(method, control(method, options, "file-drop-field", nil, { data: { lc_upload_label: @template.send(:lc_t, "lostcoords.ui.file_drop.uploading"), **(wiring || {}) } }))
    end

    alias_method :rails_check_box, :check_box
    private :rails_check_box

    # The bare control, for a checkbox inside a custom label row. role: "switch" draws it as a switch.
    def check_box(method, options = {}, checked_value = "1", unchecked_value = "0")
      switch = options[:role].to_s == "switch"
      super(method, control(method, options, (switch ? "switch-input" : "checkbox-input"), (switch ? "lc-switch" : "lc-checkbox")), checked_value, unchecked_value)
    end
    alias checkbox check_box

    def radio_button(method, tag_value, options = {})
      super(method, tag_value, control(method, options, "radio-input", "lc-radio"))
    end

    # A checkbox in its label. As on lc_checkbox, class: places the label, and the input's own
    # attributes, id:, aria: and input_attributes: reach the input.
    def choice(method, label: nil, hint: nil, checked_value: "1", unchecked_value: "0", **options)
      choice_label("checkbox", method, label, hint, options) do |wired, input|
        rails_check_box(method, control(method, wired, "checkbox-input", "lc-checkbox", input), checked_value, unchecked_value)
      end
    end

    # A checkbox drawn as a switch, in its label.
    def switch(method, label: nil, hint: nil, checked_value: "1", unchecked_value: "0", **options)
      choice_label("switch", method, label, hint, options) do |wired, input|
        rails_check_box(method, control(method, wired, "switch-input", "lc-switch", { role: "switch" }.merge(input)), checked_value, unchecked_value)
      end
    end

    # One kit checkbox per item. A block renders each item itself, as in Rails.
    def collection_check_boxes(method, collection, value_method, text_method, options = {}, html_options = {}, &block)
      return super if block

      super(method, collection, value_method, text_method, options, html_options) do |item|
        base = field_id(method, item.value)
        @template.send(:lc_choice_label, "checkbox", item.text, { id: base, class: "lc-checkbox", data: { slot: "checkbox-input" } }, base) { |wired| item.check_box(invalid(method, wired)) }
      end
    end

    # One kit radio per item. A block renders each item itself, as in Rails.
    def collection_radio_buttons(method, collection, value_method, text_method, options = {}, html_options = {}, &block)
      return super if block

      super(method, collection, value_method, text_method, options, html_options) do |item|
        base = field_id(method, item.value)
        @template.send(:lc_choice_label, "radio", item.text, { id: base, class: "lc-radio", data: { slot: "radio-input" } }, base) { |wired| item.radio_button(invalid(method, wired)) }
      end
    end

    # lc_file_drop around this attribute's file_field, with the attribute's errors. Options other
    # than the drop zone's go to the input.
    def file_drop(method, **options)
      errors = errors_for(method)
      zone = @template.lc_file_drop(**options.slice(*FILE_DROP_OPTIONS), data: { invalid: (true if errors.any?) }) do
        described = "#{field_id(method)}-error" if errors.any?
        file_field(method, @template.send(:lc_attributes, { class: "lc-sr-only", aria: { describedby: described } }, options.except(*FILE_DROP_OPTIONS)))
      end
      @template.safe_join([ zone, *@template.send(:lc_field_messages, field_id(method), nil, errors) ])
    end

    # lc_avatar_upload for the attribute, with its errors, in a form made multipart. remove: names the
    # attribute of the remove checkbox, such as :remove_avatar. The photo is the attribute's Active
    # Storage attachment, once saved, unless src: gives one (a variant's URL, say). As on
    # lc_avatar_upload, class: and the other attributes reach its root and input_attributes: the
    # file input; direct_upload: true is the input's. A block renders the avatar.
    def avatar_upload(method, remove: nil, direct_upload: nil, **options, &block)
      self.multipart = true
      kit = options.slice(*AVATAR_UPLOAD_OPTIONS)
      kit[:src] = attached_url(method) unless kit.key?(:src)
      kit[:input_attributes] = { id: field_id(method), direct_upload: direct_upload }.compact.merge(kit[:input_attributes] || {})
      @template.lc_avatar_upload(name: field_name(method), remove: (field_name(remove) if remove), error: errors_for(method), **kit, **options.except(*AVATAR_UPLOAD_OPTIONS), &block)
    end

    def label(method, text = nil, options = {}, &block)
      text, options = nil, text if text.is_a?(Hash)
      super(method, text, @template.send(:lc_attributes, { class: "lc-label", data: { slot: "field-label" } }, options), &block)
    end

    # submit and button take lc_button's variant:, tone:, size: and block:.
    def submit(value = nil, options = {})
      value, options = nil, value if value.is_a?(Hash)
      super(value, button_options(options))
    end

    def button(value = nil, options = {}, &block)
      value, options = nil, value if value.is_a?(Hash)
      super(value, button_options(options), &block)
    end

    # lc_emoji_picker for the attribute: its name and value come from the model.
    def emoji_picker(method, label:, **options)
      value = object.respond_to?(method) ? object.public_send(method) : nil
      @template.lc_emoji_picker(name: field_name(method), label: label, **{ id: "#{field_id(method)}_picker", value: value }.merge(options))
    end

    # lc_combobox for the attribute: its id and name come from the model, and so does its value with
    # choices:. With src: the field can't look the value's label up: pass value: [label, value].
    def combobox(method, options = {})
      options = options.to_h.symbolize_keys.except(:namespace) # field's, for Rails' own controls
      value = object.public_send(method) if options[:choices] && !options.key?(:value) && object.respond_to?(method)
      @template.lc_combobox(**invalid(method, { id: field_id(method), name: field_name(method), value: value }.merge(options)))
    end

    # lc_rating as an input for the attribute: its name, value and errors come from the model, and
    # its legend is the attribute's label unless label: gives one. The rest are lc_rating's and its
    # fieldset's (clearable:, max:, hint:).
    def rating(method, label: nil, **options)
      value = object.public_send(method) if object.respond_to?(method)
      @template.lc_rating(name: field_name(method), value: value, label: label || label_text(method), id: field_id(method), error: errors_for(method), **options)
    end

    # lc_tag_input for the attribute: its id and name come from the model, and so do its tags, from
    # an array or a comma-separated string. form.field(:tags, as: :tag_input) adds the label, hint
    # and errors.
    def tag_input(method, options = {})
      options = options.to_h.symbolize_keys.except(:namespace) # field's, for Rails' own controls
      value = object.public_send(method) if !options.key?(:value) && object.respond_to?(method)
      value = value.split(",") if value.is_a?(String)
      @template.lc_tag_input(**invalid(method, { id: field_id(method), name: field_name(method), value: value || [] }.merge(options)))
    end

    # Rails' hidden_field. track: true makes it the value of a control of yours, which your script
    # writes and then dispatches change from: it counts as an unsaved change, and a draft keeps it
    # and puts it back (data-lc-value, the value it renders with).
    def hidden_field(method, options = {})
      options = options.to_h.symbolize_keys
      return super(method, options) unless options.delete(:track)

      value = options.fetch(:value) { object.public_send(method) if object.respond_to?(method) }
      data = { lc_value: [ value ].compact.map(&:to_s).reject(&:empty?).to_json }
      super(method, @template.send(:lc_attributes, { data: data }, options))
    end

    # Label, control, hint and the attribute's errors in one field. The label is the attribute's
    # helpers.label translation or its human name. as: names the control helper; as: :select takes
    # choices: and Rails' select options such as include_blank:, and as: :combobox takes choices: or
    # src:. id: is the control's id, which the label, hint and error follow. required: and
    # optional: work as on lc_field, and size: :sm compacts the label and the control. A block
    # renders a custom control and receives its attributes to splat with `**control`.
    def field(method, label: nil, hint: nil, as: :text_field, id: nil, required: nil, optional: nil, choices: nil, **options, &block)
      size = :sm if options[:size].to_s == "sm"
      @template.lc_field(label: label || label_text(method), id: id || field_id(method), hint: hint, error: errors_for(method), required: required, optional: optional, size: size) do |control|
        next @template.capture(control, &block) if block

        # The id is the field's, the form's namespace in it already; Rails would add it again.
        attributes = @template.send(:lc_attributes, options.except(*SELECT_OPTIONS), control.to_hash).merge(namespace: nil)
        if as.to_sym == :select
          select(method, choices, options.slice(*SELECT_OPTIONS), attributes)
        elsif as.to_sym == :combobox
          combobox(method, attributes.merge(choices: choices))
        else
          public_send(as, method, attributes.merge(options.slice(*SELECT_OPTIONS)))
        end
      end
    end

    # lc_error_summary for the model's errors, each linked to its control. Render it first in the form.
    def error_summary(**options)
      return unless object.respond_to?(:errors)

      errors = object.errors.select { |error| error.attribute == :base || shown?(error.attribute) }.map { |error| [ error.full_message, (field_id(error.attribute) unless error.attribute == :base) ] }
      @template.lc_error_summary(errors, **options)
    end

    private
      def button_options(options)
        look, = Button.parse(options.slice(*BUTTON_OPTIONS))
        @template.send(:lc_attributes, @template.send(:lc_button_root, **look), options.except(*BUTTON_OPTIONS))
      end

      # size: is the control's height; the HTML attribute, a number, goes in input_attributes:.
      def control_size!(options)
        size = options.delete(:size)
        raise ArgumentError, "size: is the control's height, :sm, :md or :lg; the HTML size attribute goes in input_attributes: { size: #{size} }" if size.to_s.match?(/\A\d+\z/)

        size.nil? ? :md : size.to_sym
      end

      # aria-invalid for an attribute with errors, unless the caller set it either way.
      def invalid(method, options)
        return options unless errors_for(method).any?

        options = @template.send(:lc_normalize_attributes, options)
        options.dig(:aria, :invalid).nil? ? @template.send(:lc_attributes, options, { aria: { invalid: true } }) : options
      end

      # A control's attributes: the kit's class and slot, the caller's on top, aria-invalid from the model.
      def control(method, options, slot, classes, more = {})
        options = @template.send(:lc_attributes, options, more)
        invalid(method, @template.send(:lc_attributes, { class: classes, data: { slot: slot } }, options))
      end

      # lc_select's span around Rails' <select>, html_options split between them as on lc_select.
      def select_wrapper(method, html_options)
        html_options = html_options.to_h.symbolize_keys
        Select.refuse_removed!(html_options.slice(:wrapper_attributes))
        size = control_size!(html_options)
        rails = html_options.slice(*RAILS_OPTIONS)
        box, select = @template.send(:lc_control_attributes, html_options.except(:input_attributes, *RAILS_OPTIONS), :select, html_options.fetch(:input_attributes, {}))
        @template.send(:lc_select_wrapper, size, box, control(method, select, "select", nil)) { |html| yield html.merge(rails) }
      end

      # The label around a choice, with options split between it and the input, which the block
      # gets with the label's wiring.
      def choice_label(slot, method, text, hint, options)
        options = options.to_h.symbolize_keys
        box, input = @template.send(:lc_control_attributes, options.except(:input_attributes, *RAILS_OPTIONS), :input, options.fetch(:input_attributes, {}))
        input = input.merge(options.slice(*RAILS_OPTIONS))
        @template.send(:lc_choice_label, slot, text || label_text(method), {}, field_id(method), hint: hint, errors: errors_for(method), **box) { |wired| yield wired, input }
      end

      # The URL of an Active Storage attachment the record has saved; a file a failed save attached
      # has no URL yet.
      def attached_url(method)
        attachment = object.public_send(method) if object.respond_to?(method)
        return unless attachment.respond_to?(:attached?) && attachment.attached?
        return if attachment.respond_to?(:attachment) && !attachment.attachment&.persisted?

        @template.url_for(attachment)
      end

      def errors_for(method)
        object.respond_to?(:errors) && shown?(method) ? object.errors.full_messages_for(method) : []
      end

      # Whether the attribute's errors show. While a request only validates (lc_validating?), they
      # show for the fields the person has changed: the rest are still to fill in, not wrong. A name
      # the form sends as several parameters ("tags[]", "due_on(1i)") is the attribute's.
      def shown?(method)
        return true unless @template.try(:lc_validating?)

        @touched ||= @template.lc_touched_fields.map { |name| name.sub(/\(\d+[a-z]?\)\z/, "").delete_suffix("[]") }
        method != :base && @touched.include?(field_name(method))
      end

      # What form.label shows: the helpers.label translation, or the attribute's human name.
      def label_text(method)
        ActionView::Helpers::Tags::Translator.new(object, object_name.to_s, method.to_s, scope: "helpers.label").translate || method.to_s.humanize
      end
  end
end
