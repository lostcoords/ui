
module Showcase
  # stage: :panel shows the example centred in a muted panel that sets the same context as a card.
  # :bare shows it on the page at full width, for surfaces (cards, code blocks, tables) and page layouts.
  STAGES = %i[panel bare].freeze

  # controllers: the app's own Stimulus controllers the example relies on (app/javascript/controllers),
  # shown after its markup so a reader can reproduce it.
  Example = Data.define(:specimen, :title, :stage, :controllers) do
    def initialize(specimen:, title:, stage:, controllers: [])
      raise ArgumentError, "unknown stage #{stage.inspect}" unless STAGES.include?(stage)

      super
    end

    # The controllers' source as code blocks for either host, the app's JavaScript being the same in both.
    def scripts
      controllers.map do |name|
        file = "#{name.to_s.underscore}_controller.js"
        { source: File.read(File.expand_path("../javascript/controllers/#{file}", __dir__)).strip, language: :javascript, label: file }
      end
    end

    def source = File.read(File.expand_path("../views/showcase/specimens/_#{specimen}.html.erb", __dir__)).strip

    # The same example as TSX for @lostcoords/ui/jsx (DocsTsx::Result), or why it has none.
    def tsx(id: "my-component")
      result = tsx_source(id)
      gap = DocsTsx::DIVERGENT[specimen.to_s]
      return DocsTsx::Result.new(nil, gap) if gap && result.available?

      only = DocsTsx.turbo_only(source) || DocsTsx.rails_only(source) unless result.available?
      only ? DocsTsx::Result.new(nil, only) : result
    end

    # The TSX read from the ERB, or the specimen's own _<name>.tsx beside it when the ERB is too dynamic to read.
    def tsx_source(id = "my-component")
      own = File.expand_path("../views/showcase/specimens/_#{specimen}.tsx", __dir__)
      return DocsTsx.from(source.gsub("EXAMPLE_ID", id)) unless File.exist?(own)

      DocsTsx::Result.new(File.read(own).strip.gsub("EXAMPLE_ID", id), nil)
    end

    def note
      case specimen
      when :sidebar
        "Set the height on the sidebar. The panel and workspace scroll independently. Mark a button in each with data-lc-sidebar-toggle to enable collapsing and reopening. The panel stays inline without both buttons. Set drawer: false to keep the same layout at phone widths."
      when :image_card
        "Keep the cutout beside the card so its corners still clip the photo. The caption names the whole link. When a record has no photo, keep its space with a placeholder."
      when :image_choices
        "Name each radio with its image. The check uses an opaque surface so it stays visible on both pictures. Arrow keys change the selection and Reset restores the initial values."
      when :image
        "Rails reads the asset's size from its file. In TypeScript, use connectHost(() => ({ image: resolveImage })). The resolver takes the logical name and returns { src, width, height } synchronously. Width and height can each be overridden. Use an empty alt for decoration and CSS to set the displayed size. The outline variant gives a photograph an inset edge. The photograph is by Hannah Wei and is available under CC0."
      when :button_rows
        "Put lc-button-row on each adjacent action. Hover and press change the fill while the row stays still. Leave the corners square for a flush edge or set --lc-button-radius for rounded corners. For data in columns, use a table. Its sm padding makes rows denser. The none option removes only the outer columns’ edge padding."
      when :button_custom_icon
        'For custom SVGs, use data-icon="inline-start" or data-icon="inline-end". The button reduces padding on that edge for optical balance. The icon: option sets this automatically.'
      when :badge_brands
        "Use a brand mark to identify a product by name. The mark and label share the brand colour. Choose a tone to override it. For your own mark, put an SVG in app/assets/icons or call registerIcons in TypeScript. Set --lc-badge-ink and --lc-badge-bg on the badge using its data-badge-icon attribute."
      when :badge_inline
        "Inline badges scale with the text around them. Keep the meaning in the label. The icon is decorative. Use a link or button for an action."
      when :icon_badge_own
        'Put an SVG file in app/assets/icons and use its name where an icon name goes: rubyonrails.svg is "rubyonrails". It draws in the text colour. An icon of yours replaces a Heroicon of the same name. In TypeScript, import each file with { type: "text" } and pass them to registerIcons once.'
      when :form_validate
        "The action validates and renders the form again without saving when the request only validates: return render :new, status: :unprocessable_content if lc_validating?(@project) || !@project.save. It needs Turbo 8.0.18 or newer. These docs are static pages, so here the server never answers."
      when :dialog_review
        "Keep the name and key facts outside the two steps. Mark only the actions if the rest stays put. Review focuses the marked heading or field, or Back by default. Back and Escape return focus to Review. Escape again closes the dialog. Listen for lc-dialog:step and read event.detail.step (review or details). This example closes on Send. For a request, keep the dialog open for errors and call dialog.close() on success. Reopening starts on details."
      when :dialog_remote
        "The link opens the shell immediately and fetches the body from its href. Return a frame with the same body id in the response, using lc_modal_frame or LcModalFrame. A direct visit can still show the full page. Keep the title and Close control in the shell. Reserve a height with --lc-remote-dialog-body-size or use remote_dialog: :fit (remoteDialog=\"fit\") to scroll with the surrounding dialog. With a skeleton, only screen readers hear the loading message."
      end
    end

    def builders
      names = KitComponents.all.map(&:name)
      source.scan(/\blc_\w+/).map(&:to_sym).uniq & names
    end
  end

  # A section documents the helpers it owns. Other helpers its examples call link to their own page.
  Section = Data.define(:id, :title, :description, :examples, :components) do
    def initialize(id:, title:, description:, examples:, components: [ :"lc_#{id}" ])
      super
    end

    def builders = examples.flat_map(&:builders).uniq
    def related = builders - components
  end

  def self.sections
    @sections ||= [
      Section.new(:foundations, "Foundations", "Typography, spacing and reading rhythm shared by every app.", [
        Example.new(:typography, "Text styles", :panel),
        Example.new(:typography_japanese, "Japanese text", :panel),
        Example.new(:group_label, "Group label", :panel),
        Example.new(:layout, "Page rhythm", :bare),
        Example.new(:layout_responsive, "Responsive containers", :bare),
        Example.new(:reading, "Reading content", :bare),
        Example.new(:reading_japanese, "Japanese reading", :bare),
        Example.new(:motion_controls, "Hover and press", :panel),
        Example.new(:motion_feedback, "Motion feedback", :panel),
        Example.new(:layout_split, "Main column and aside", :bare),
        Example.new(:layout_columns, "Balanced columns", :bare),
        Example.new(:typography_tones, "Tones, breakpoint sizes and anchor targets", :panel),
        Example.new(:reading_large, "Large reading", :bare),
        Example.new(:page_layouts, "Page layouts and heading families", :bare)
      ], %i[lc_stack lc_inline lc_container lc_page lc_split lc_columns lc_section lc_section_header lc_heading lc_text lc_prose]),
      Section.new(:button, "Button", "Actions, links and forms.", [
        Example.new(:button, "Default", :panel),
        Example.new(:button_options, "Variants", :panel),
        Example.new(:button_tones, "Destructive tone", :panel),
        Example.new(:button_glass, "Glass over content", :bare),
        Example.new(:button_sizes, "Sizes", :panel),
        Example.new(:button_with_icon, "With an icon", :panel),
        Example.new(:button_custom_icon, "Custom icons and content", :panel),
        Example.new(:button_busy, "Busy", :panel),
        Example.new(:button_disabled, "Disabled", :panel),
        Example.new(:button_link, "As a link", :panel),
        Example.new(:button_form, "HTTP actions", :panel),
        Example.new(:icon_button, "Icon buttons", :panel),
        Example.new(:select_trigger, "Select trigger", :panel),
        Example.new(:split_button, "Split button", :panel),
        Example.new(:split_button_variants, "Split button variants and sizes", :panel),
        Example.new(:button_pending, "Pending links, forms and frames", :panel),
        Example.new(:button_cooldown, "Resend cooldown", :panel),
        Example.new(:icon_button_count, "Icon buttons with a count", :panel),
        Example.new(:button_elevated, "Elevated over a map or a photo", :bare),
        Example.new(:button_stacked, "Stacked toolbar, tight chips and corners", :panel),
        Example.new(:button_rows, "Adjacent actions", :panel)
      ], %i[lc_button lc_button_link_to lc_button_to lc_icon_button lc_icon_button_link_to lc_icon_button_to lc_icon lc_select_trigger lc_split_button]),
      Section.new(:copy_button, "Copy button", "Copy text or a live field value with animated confirmation and accessible feedback.", [
        Example.new(:copy_button, "Labels, icons and disabled controls", :panel),
        Example.new(:copy_button_source, "Copy from an element", :panel),
        Example.new(:copy_button_localized, "Translated labels", :panel),
        Example.new(:copy_button_share, "Share, or copy where the browser has no share sheet", :panel),
        Example.new(:copy_button_layout, "A full-width button, another icon, and only the icon on a phone", :panel),
        Example.new(:copy_button_files, "Share a picture made on the page", :panel, %w[share_picture]),
        Example.new(:copy_button_download, "Download it where it can't be shared", :panel, %w[share_picture]),
        Example.new(:copy_button_dialog, "Share a project from a dialog", :panel, %w[share_dialog])
      ]),
      Section.new(:badge, "Badge", "Labels, counts and status.", [
        Example.new(:badge, "Tones", :panel),
        Example.new(:badge_status, "Pill status", :panel),
        Example.new(:badge_inline, "In a sentence", :panel),
        Example.new(:badge_brands, "Languages and AI tools", :panel)
      ]),
      Section.new(:toggle, "Toggle", "Pressed controls, filter links and radio choices.", [
        Example.new(:toggle, "Filters", :panel),
        Example.new(:toggle_links, "Navigation", :panel),
        Example.new(:toggle_disabled, "Disabled, filled and dashed", :panel),
        Example.new(:toggle_icons, "Icon-only toggles", :panel),
        Example.new(:toggle_to, "A toggle that saves on the server", :panel)
      ], %i[lc_toggle lc_toggle_to]),
      Section.new(:avatar, "Avatar", "Initials or an image representing a person.", [
        Example.new(:avatar, "Initials and images", :panel),
        Example.new(:avatar_sizes, "Sizes", :panel),
        Example.new(:avatar_stack, "Avatar groups", :panel),
        Example.new(:avatar_badge, "Corner badge", :panel)
      ], %i[lc_avatar lc_avatar_stack lc_avatar_badge]),
      Section.new(:image, "Image", "An image sized from its file, so the page keeps its room while it loads.", [
        Example.new(:image, "Sized from the file", :panel),
        Example.new(:image_card, "One destination with or without a photo", :bare),
        Example.new(:image_choices, "Choose a cover and avatar", :bare)
      ]),
      Section.new(:icon_badge, "Icon badge", "A small container for a symbol.", [
        Example.new(:icon_badge, "Shapes and sizes", :panel),
        Example.new(:icon_badge_round, "Round icons and tones", :panel),
        Example.new(:icon_badge_own, "Your own icons", :panel)
      ]),
      Section.new(:card, "Card", "Surfaces for related content.", [
        Example.new(:card, "Default", :bare),
        Example.new(:card_compact, "Compact", :bare),
        Example.new(:card_link, "Linked card", :bare),
        Example.new(:card_inset, "Custom spacing", :bare),
        Example.new(:card_unpadded, "Edge-to-edge content", :bare),
        Example.new(:card_form, "With form controls", :bare),
        Example.new(:card_validation, "Validation feedback", :bare),
        Example.new(:card_page, "In the page's colour, on a muted band", :bare),
        Example.new(:card_row, "Content in a row", :bare),
        Example.new(:card_roomy, "Roomy", :bare),
        Example.new(:card_interactive, "Interactive, with its radius and end padding", :bare)
      ]),
      Section.new(:glass, "Glass", "A translucent surface for controls floating over content.", [
        Example.new(:glass, "Search bar", :bare)
      ]),
      Section.new(:table, "Table", "Native tables with clear headers and subtle row dividers, headers that link to the page sorted by their column, and rows to select for a bulk action.", [
        Example.new(:table, "Records", :bare),
        Example.new(:table_sort, "Sort links", :bare),
        Example.new(:table_selection, "Row selection and bulk actions", :bare),
        Example.new(:table_matching, "Every matching row, a one-way sort and the scroller's attributes", :bare),
        Example.new(:table_groups, "Rows in groups, each under its title", :bare)
      ]),
      Section.new(:empty_state, "Empty state", "A starting point when there is no content yet.", [
        Example.new(:empty_state, "Empty state", :panel),
        Example.new(:empty_state_composed, "Title, text and icon on a card", :bare),
        Example.new(:empty_state_media, "An illustration of your own", :panel),
        Example.new(:empty_state_padding, "In a list, with its own padding", :panel)
      ]),
      Section.new(:field, "Field", "Labels, controls and validation that stay connected.", [
        Example.new(:field, "Label and hint", :panel),
        Example.new(:invalid_field, "Validation", :panel),
        Example.new(:rails_field, "Rails forms", :panel),
        Example.new(:layout_form_actions, "Form actions", :panel),
        Example.new(:form_builder, "Form builder", :panel),
        Example.new(:fieldset, "Grouped controls", :panel),
        Example.new(:file_drop, "File drop", :panel),
        Example.new(:file_drop_limits, "Limits, a list and a preview", :panel),
        Example.new(:file_field_limits, "Limits on a file field", :panel),
        Example.new(:error_summary, "Error summary, required and optional", :panel),
        Example.new(:form_auto_submit, "Saved as you type", :panel),
        Example.new(:form_optimistic, "Optimistic changes", :panel),
        Example.new(:form_validate, "Live validation", :panel),
        Example.new(:form_unsaved, "Unsaved changes and drafts", :panel),
        Example.new(:form_unsaved_dialog, "Unsaved changes in a dialog", :panel),
        Example.new(:form_auto_submit_change, "Saved when a field is done", :panel)
      ], %i[lc_field lc_fieldset lc_error_summary lc_form_with lc_file_drop]),
      Section.new(:checkbox, "Checkbox", "Native checkboxes with labels and hints.", [
        Example.new(:checkbox, "Checkboxes", :panel),
        Example.new(:checkbox_chips, "Chips", :panel)
      ]),
      Section.new(:code_block, "Code block", "Source code with a copy button; several sources get a tab each.", [
        Example.new(:code_block, "One source", :bare),
        Example.new(:code_block_sources, "Several sources", :bare),
        Example.new(:code_block_long, "A long source", :bare),
        Example.new(:code_block_attached, "Joined to a preview", :bare),
        Example.new(:code_block_hover, "Copy on hover", :bare)
      ]),
      Section.new(:radio, "Radio", "One choice from a short list.", [
        Example.new(:radio, "Radio group", :panel),
        Example.new(:radio_cards, "Cards", :panel),
        Example.new(:radio_columns, "Cards in columns", :panel),
        Example.new(:radio_tiles, "Tiles with an icon", :panel)
      ], %i[lc_radio lc_choice_group]),
      Section.new(:switch, "Switch", "An on or off setting that submits like a checkbox.", [
        Example.new(:switch, "Switches", :panel),
        Example.new(:switch_reminder, "Keep the time when a reminder is off", :panel, %w[reminder])
      ]),
      Section.new(:input, "Input", "Native single-line input.", [
        Example.new(:input, "Sizes", :panel),
        Example.new(:input_states, "Disabled and read-only", :panel),
        Example.new(:input_icon, "Search with an outline, soft fill or pill", :panel),
        Example.new(:input_otp, "One-time code", :panel),
        Example.new(:input_date, "Dates and times, with min and max", :panel),
        Example.new(:input_date_japanese, "A date written out in Japanese", :panel),
        Example.new(:input_count, "A character count", :panel),
        Example.new(:input_edge, "A resting edge and text size of your own", :panel),
        Example.new(:input_focus, "Focus as it arrives, in a frame loaded on demand", :panel)
      ]),
      Section.new(:select, "Native select", "Native options with consistent sizing.", [
        Example.new(:select, "Native select", :panel)
      ]),
      Section.new(:textarea, "Textarea", "Room for more than one line.", [
        Example.new(:textarea, "Textarea", :panel),
        Example.new(:textarea_count, "A character count", :panel)
      ]),
      Section.new(:alert, "Alert", "Inline feedback, warnings and errors.", [
        Example.new(:alert, "Error", :panel),
        Example.new(:alert_success, "Success", :panel),
        Example.new(:alert_details, "Title and actions", :panel)
      ]),
      Section.new(:tabs, "Tabs", "Panels of related content behind one tab list, with arrow key navigation.", [
        Example.new(:tabs, "Tabs", :bare),
        Example.new(:tabs_param, "The open tab in the address", :bare)
      ]),
      Section.new(:breadcrumb, "Breadcrumb", "The path to the current page.", [
        Example.new(:breadcrumb, "Breadcrumb", :panel)
      ]),
      Section.new(:nav_list, "Nav list", "Navigation that marks the current page: sidebars, page contents, tab rows and a phone dock.", [
        Example.new(:nav_list, "Sidebar", :panel),
        Example.new(:nav_list_row, "Row", :bare),
        Example.new(:nav_list_tabs, "Underlined tabs that share the row", :bare),
        Example.new(:nav_list_compact, "A compact row that fits a phone", :bare),
        Example.new(:nav_list_slide, "A mark that slides between panels", :bare),
        Example.new(:nav_list_frame, "Tabs inside the frame they swap", :panel),
        Example.new(:nav_list_tabs_scroll, "A row that scrolls when it overflows", :bare),
        Example.new(:nav_list_dock, "Tabs that become the phone's dock", :panel),
        Example.new(:nav_list_sidebar, "One sidebar that docks below md", :bare)
      ]),
      Section.new(:sidebar, "Sidebar", "A collapsible panel beside a workspace. Below md the same panel opens in a side sheet and keeps its scroll position.", [
        Example.new(:sidebar, "Review queue and notes", :bare)
      ]),
      Section.new(:toc, "Table of contents", "An \"On this page\" list that marks the section the reader has scrolled to.", [
        Example.new(:toc, "Links you list", :panel),
        Example.new(:toc_headings, "From rendered headings", :bare),
        Example.new(:toc_root, "Sections that scroll in a panel", :bare),
        Example.new(:toc_tabs, "Section tabs in a row", :bare)
      ]),
      Section.new(:docs_shell, "Docs shell", "A documentation page: a sidebar of pages, the page and a contents column, with a menu on phones.", [
        Example.new(:docs_shell, "Sidebar, page and contents", :bare)
      ]),
      Section.new(:pager, "Pager", "Links to the previous and next pages of a sequence.", [
        Example.new(:pager, "Cards", :panel),
        Example.new(:pager_icons, "Arrow buttons for a page header", :panel)
      ]),
      Section.new(:pagination, "Pagination", "Numbered pages of a list, with previous and next, from Pagy or a page and a count.", [
        Example.new(:pagination, "Numbered pages", :panel),
        Example.new(:pagination_many, "Many pages, with gaps", :panel),
        Example.new(:pagination_narrow, "In a narrow column", :panel)
      ]),
      Section.new(:progress, "Progress and meter", "How far a task has got, and a measurement within a range, on the browser's own elements.", [
        Example.new(:progress, "Progress and tones", :panel),
        Example.new(:progress_indeterminate, "Indeterminate", :panel),
        Example.new(:meter_budget, "A budget, where less is better", :panel),
        Example.new(:meter_study, "Study progress, where more is better", :panel)
      ], %i[lc_progress lc_meter]),
      Section.new(:app_header, "App header", "A sticky glass header with your brand, navigation and actions.", [
        Example.new(:app_header, "Header", :bare)
      ]),
      Section.new(:dock, "Dock", "A floating bar of primary destinations and quick actions at the bottom of a phone screen.", [
        Example.new(:dock, "Dock with actions", :panel)
      ]),
      Section.new(:link, "Link", "Inline text links with a visible underline.", [
        Example.new(:link, "Tones", :panel)
      ]),
      Section.new(:skip_link, "Skip link", "Lets keyboard users jump past repeated navigation.", [
        Example.new(:skip_link, "Skip link", :panel)
      ]),
      Section.new(:description_list, "Description list", "Labelled details, such as record properties.", [
        Example.new(:description_list, "Details", :bare)
      ]),
      Section.new(:toggle_group, "Toggle group", "Mutually exclusive choices with keyboard navigation and form values.", [
        Example.new(:toggle_group, "Mutually exclusive choices", :panel),
        Example.new(:toggle_group_links, "Navigation links", :panel),
        Example.new(:toggle_group_pills, "Pills, wrapping or in one scrolling row", :panel),
        Example.new(:toggle_group_form, "Form values, native radios and reset", :panel),
        Example.new(:toggle_group_icons, "Icons, stacked and adaptive layouts", :panel),
        Example.new(:toggle_group_scroll, "A scrolling track", :panel),
        Example.new(:toggle_group_grid, "A grid of choices whose labels wrap", :panel),
        Example.new(:toggle_group_app, "Chosen by your own controller, and a row run to the page's edge", :panel)
      ], %i[lc_toggle_group lc_toggle_group_item]),
      Section.new(:theme, "Theme switcher", "Light, dark or the device's own appearance, applied before the first paint.", [
        Example.new(:theme_switcher, "Light, dark and system", :panel),
        Example.new(:theme_switcher_menu, "In a menu, for a header", :panel),
        Example.new(:theme_switcher_toggle, "One press, light or dark", :panel),
        Example.new(:theme_switcher_persist, "Saved on your server", :panel),
        Example.new(:theme_assets, "Images for one theme", :panel),
        Example.new(:theme_color, "The browser's bars", :panel)
      ], %i[lc_theme_switcher lc_theme_script lc_theme_color_meta_tag]),
      Section.new(:view_transition, "View transitions", "Elements that move into their place on the next page as it is visited.", [
        Example.new(:view_transition, "Across visits", :panel),
        Example.new(:view_transition_pressed, "Only the one pressed", :panel),
        Example.new(:view_transition_live, "A permanent element kept live", :panel)
      ], %i[lc_view_transition_meta_tag]),
      Section.new(:spinner, "Spinner", "An action in progress.", [
        Example.new(:spinner, "Sizes and labels", :panel)
      ]),
      Section.new(:skeleton, "Skeleton", "A placeholder while content loads.", [
        Example.new(:skeleton, "Placeholder", :panel),
        Example.new(:skeleton_shapes, "Height and shape", :panel)
      ]),
      Section.new(:menu, "Menu", "Actions in a floating panel.", [
        Example.new(:row_menu, "Actions", :panel),
        Example.new(:menu_options, "Icon trigger, hints, choices, groups and the current page", :panel),
        Example.new(:menu_shortcuts, "Keyboard shortcuts", :panel),
        Example.new(:menu_shared, "One menu for every row", :panel),
        Example.new(:menu_lazy, "Items that load as it first opens", :panel)
      ], %i[lc_menu lc_menu_option lc_menu_radio lc_menu_checkbox lc_menu_group lc_menu_trigger_attributes]),
      Section.new(:popover, "Popover", "Content anchored to a trigger.", [
        Example.new(:open_popover, "Anchored content", :panel),
        Example.new(:hint_popover, "Hint on hover and tap", :panel),
        Example.new(:row_popover, "Opened from a row", :panel),
        Example.new(:popover_triggers, "Several triggers in a row of yours", :panel),
        Example.new(:popover_shared, "One panel for a list of cards", :panel, %w[photo_credit])
      ], %i[lc_popover lc_popover_trigger_attributes]),
      Section.new(:tooltip, "Tooltip", "A short hint on hover and keyboard focus.", [
        Example.new(:tooltip, "Tooltips", :panel)
      ]),
      Section.new(:dialog, "Dialog", "A focused task, with a sheet layout on phones. To review one action on the same record, keep its key facts visible and switch the prompt and actions in place. A separate modal covers the previous sheet on phones. Dismissing it restores the sheet with its form and scroll position intact.", [
        Example.new(:modal_dialog, "Modal", :panel),
        Example.new(:dialog_fit, "Mobile dialog", :panel),
        Example.new(:dialog_heights, "Mobile height options", :panel),
        Example.new(:dialog_keyboard, "A form over the phone's keyboard", :panel),
        Example.new(:dialog_context, "Compact dialog", :panel),
        Example.new(:dialog_centred, "Centred title, full-width body", :panel),
        Example.new(:dialog_below, "Below its trigger", :panel),
        Example.new(:dialog_open_by_id, "Opened by id from anywhere", :panel),
        Example.new(:sheet, "Sheet with its own content", :panel),
        Example.new(:dialog_controlled, "Opened by your controller", :panel),
        Example.new(:confirm_dialog, "Turbo confirm", :panel),
        Example.new(:dialog_frame, "Loaded into a Turbo frame", :panel),
        Example.new(:dialog_modal_frame, "Over any page, from the layout's modal frame", :panel),
        Example.new(:dialog_remote, "Open while the body loads", :panel),
        Example.new(:dialog_side, "Side drawer", :panel),
        Example.new(:dialog_long, "A long body", :panel),
        Example.new(:dialog_review, "Review in the same dialog", :panel)
      ], %i[lc_dialog lc_confirm_dialog lc_sheet lc_modal_frame]),
      Section.new(:toast, "Toast", "Brief feedback after an action.", [
        Example.new(:toast, "Brief feedback", :panel),
        Example.new(:toast_region, "Over dialogs and sticky headers", :panel),
        Example.new(:toast_region_placement, "Centred, at the top on phones", :panel),
        Example.new(:toast_undo, "Undo", :panel),
        Example.new(:toast_after_refresh, "Held until the page refreshes", :panel),
        Example.new(:toast_announce, "Read out a stream update", :panel),
        Example.new(:toast_requests, "Failed requests and offline", :panel),
        Example.new(:toast_region_variant, "Inverted, smoked glass", :panel),
        Example.new(:toast_region_stack, "A stacked deck", :panel),
        Example.new(:toast_event, "From a script: the lc:toast event", :panel)
      ], %i[lc_toast lc_toast_region]),
      Section.new(:hotkeys, "Hotkeys", "Keyboard shortcuts on links and buttons, and a dialog that lists them.", [
        Example.new(:hotkeys, "Shortcuts, sequences and the ? dialog", :panel),
        Example.new(:hotkeys_grades, "Grading with 1 to 4", :panel),
        Example.new(:hotkeys_fields, "A shortcut that works while typing", :panel)
      ], %i[lc_hotkeys_dialog]),
      Section.new(:search, "Search", "A full-screen search with grouped results.", [
        Example.new(:search, "Filtered in the browser", :panel),
        Example.new(:search_history, "Recent searches", :panel),
        Example.new(:search_anchored, "A dropdown from its box", :panel),
        Example.new(:search_plain, "Inside a bar of your own", :panel)
      ], %i[lc_search lc_search_group lc_search_result]),
      Section.new(:combobox, "Combobox", "A field that suggests options as you type, from a list or from your server.", [
        Example.new(:combobox, "Who paid", :panel),
        Example.new(:combobox_server, "Cafes from the server", :panel),
        Example.new(:combobox_multiple, "Several choices and free text", :panel),
        Example.new(:combobox_results, "The server's answer", :panel)
      ], %i[lc_combobox lc_combobox_option lc_combobox_results]),
      Section.new(:reveal, "Reveal", "Content that rises in as it scrolls into view, and the in-view marker behind it for elements of your own.", [
        Example.new(:reveal, "Cards that rise in", :bare),
        Example.new(:in_view, "The in-view marker on your own element", :panel)
      ]),
      Section.new(:list_motion, "List motion", "Rows that open, light, roll and close as a page refresh adds, changes and drops them.", [
        Example.new(:list_motion, "Rows a refresh changes", :panel)
      ], %i[lc_list_motion]),
      Section.new(:collapsible, "Collapsible", "Content that expands in place.", [
        Example.new(:collapsible, "Expandable content", :bare),
        Example.new(:collapsible_summary, "Row summary with a chevron", :panel),
        Example.new(:collapsible_button, "Button summary", :panel),
        Example.new(:collapsible_group, "An accordion: one open at a time", :bare),
        Example.new(:collapsible_start, "A chevron before the title", :panel)
      ]),
      Section.new(:list_group, "List group", "Settings, choices and activity history.", [
        Example.new(:list_group, "Settings", :bare),
        Example.new(:row_link, "Row links in a card", :bare),
        Example.new(:list_field, "Form rows", :panel),
        Example.new(:list_choice, "Choice rows", :bare),
        Example.new(:list_rows, "A row that opens, a destructive row and an invalid field", :bare),
        Example.new(:list_group_plain, "Plain rows in a popover", :panel),
        Example.new(:expense_editor, "Edit dinner for two or a group", :panel, %w[expense_editor]),
        Example.new(:expense_split, "Split dinner and undo a removal", :bare, %w[expense_split]),
        Example.new(:list_activity, "Activity history", :bare)
      ], %i[lc_list_section lc_list_group lc_list_row lc_list_choice lc_list_item lc_list_field lc_row_link]),
      Section.new(:emoji, "Emoji picker", "Search, categories and skin tones.", [
        Example.new(:html, "Emoji picker", :panel),
        Example.new(:picker_panel, "Picker panel", :panel),
        Example.new(:picker_options, "Option rows and emoji tabs", :panel)
      ], %i[lc_emoji_picker lc_picker_panel]),
      Section.new(:lazy_frame, "Lazy frame", "A part of the page that loads as it reaches the screen, with a skeleton until then, and can reload on a timer.", [
        Example.new(:lazy_frame, "Loads as it comes into view", :panel),
        Example.new(:lazy_frame_error, "When it can't load", :panel),
        Example.new(:poll, "Reloaded every 15 seconds", :panel),
        Example.new(:poll_until, "Polled until the answer is done", :panel)
      ]),
      Section.new(:infinite_scroll, "Infinite scroll", "A list that adds its next page as the reader reaches its end.", [
        Example.new(:infinite_scroll, "Pages of release notes", :bare),
        Example.new(:infinite_scroll_manual, "Loads when asked, then as the reader scrolls", :bare)
      ]),
      Section.new(:stepper, "Stepper", "Where a person is in a sequence of steps, and a form split into steps that checks each one before the next.", [
        Example.new(:stepper, "Steps done, current and upcoming", :panel),
        Example.new(:form_steps, "A form in steps", :panel),
        Example.new(:form_steps_skip, "A step passed over, and the answers echoed", :panel),
        Example.new(:form_steps_ready, "A step that holds Next, a short stepper name and a fieldset passed over", :panel)
      ], %i[lc_stepper lc_form_steps]),
      Section.new(:reorder, "Reorder", "A list put in order by dragging a row's handle or the whole row, or from the keyboard, sent as the form's hidden fields.", [
        Example.new(:reorder, "Drag a handle, or move from the keyboard", :panel),
        Example.new(:reorder_scroll, "A long list that scrolls while a row is dragged", :panel),
        Example.new(:reorder_rows, "Rows of your own with their own forms, and chips in a row", :panel),
        Example.new(:reorder_plain, "A plain list, an item that doesn't drag, and the form's attributes", :panel),
        Example.new(:reorder_row, "Drag the whole row (a long press on touch), with links and buttons that still work", :panel)
      ]),
      Section.new(:avatar_upload, "Avatar upload", "A person's photo: pick or drop one, crop it in the avatar's shape, and upload the crop.", [
        Example.new(:avatar_upload, "Pick, crop and preview", :panel),
        Example.new(:avatar_upload_photo, "A photo to change or remove", :panel),
        Example.new(:avatar_upload_badge, "A camera badge and a menu", :panel),
        Example.new(:avatar_upload_color, "Colour and initials until there is a photo", :panel),
        Example.new(:avatar_upload_rotate, "Rotate and straighten, with your own trigger", :panel)
      ]),
      Section.new(:swatches, "Swatches", "Round colour choices, native radios named by their colours.", [
        Example.new(:swatches, "Choose a colour", :panel)
      ]),
      Section.new(:rating, "Rating", "Stars to choose a rating with, or to show one.", [
        Example.new(:rating, "Choose a rating", :panel),
        Example.new(:rating_display, "Show a rating", :panel)
      ]),
      Section.new(:tag_input, "Tag input", "Tags as chips in a field, each submitted as its own value.", [
        Example.new(:tag_input, "Tags with suggestions", :panel)
      ]),
      Section.new(:kbd, "Keyboard key", "A key or a shortcut, named as the reader's platform names it.", [
        Example.new(:kbd, "Shortcuts", :panel),
        Example.new(:kbd_inline, "In a sentence", :panel)
      ]),
      Section.new(:separator, "Separator", "A line between content, across or down, with an optional label.", [
        Example.new(:separator, "Across, with a label", :panel),
        Example.new(:separator_vertical, "Between links in a row", :panel),
        Example.new(:separator_tone, "Tinted with a tone", :panel)
      ]),
      Section.new(:carousel, "Carousel", "Photos or cards in a row that swipes and snaps, with previous, next and dots.", [
        Example.new(:carousel, "Photos", :panel),
        Example.new(:carousel_peek, "Cards with the next one showing", :panel),
        Example.new(:carousel_viewer, "A photo viewer opened at a photo", :panel)
      ]),
      Section.new(:snap_sheet, "Snap sheet", "A sheet that stays on a phone's screen over a full-screen view, such as a map's results, and rests at three heights: peek, half and full.", [
        Example.new(:snap_sheet, "Three rests: peek, half and full", :panel),
        Example.new(:snap_sheet_settle, "Moved by your own controls and events", :panel),
        Example.new(:snap_sheet_two, "Two rests", :panel)
      ])
    ].sort_by { |section| [ section.id == :foundations ? 0 : 1, section.title.downcase ] }.freeze
  end

  def self.component_pages = @component_pages ||= sections.reject { it.id == :foundations }.freeze

  def self.description(id) = sections.find { |section| section.id == id }.description
  def self.owner(name) = sections.find { |section| section.components.include?(name) }
end
