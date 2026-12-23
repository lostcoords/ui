module Lostcoords::Ui
  # Builders yielded by compound components, so their parts are scoped and discoverable:
  #
  #   <%= lc_alert "Your card was declined." do |alert| %>
  #     <%= alert.actions do %>…<% end %>
  #   <% end %>
  #
  # Every part carries data-slot, so a context can style it without matching classes.
  module Parts
    class Base
      def initialize(view)
        @view = view
      end

      private
        attr_reader :view

        # A part's attributes: the caller's add to the part's own.
        def attrs(defaults, attributes)
          view.send(:lc_attributes, defaults, attributes)
        end
    end

    # Splats into a control as `**field`, so the control gets the field's id and validation attributes.
    class Field < Base
      attr_reader :id

      def initialize(view, id, control)
        super(view)
        @id = id
        @control = control
      end

      def to_hash = @control
    end

    # trigger yields the attributes that wire an element to open the panel, merged with the ones passed
    # to it, and the element it renders replaces the default trigger. Shared by menus and dialogs.
    module CustomTrigger
      attr_reader :rendered_trigger

      def trigger(**attributes, &block)
        raise ArgumentError, "trigger needs a block that renders the trigger element" unless block

        @rendered_trigger = view.capture(view.send(:lc_attributes, attributes, {}, @wiring), &block)
        nil
      end
    end

    # Rows that stay put while the sheet's content scrolls under them, painted with the sheet's surface.
    # On phones the header is the sheet's title bar: the ✕ at its start and the title centred.
    # The footer bleeds to the sheet's edges and clears the home indicator.
    class Sheet < Base
      def header(**attributes, &block)
        view.tag.header(**attrs({ data: { slot: "sheet-header" } }, attributes), &block)
      end

      # Goes in the header. On phones it is the 44px ✕ every sheet closes from; from sm up it is a
      # plain icon button, placed by the caller. It closes the sheet as data-lc-dialog-close does
      # (helpers/dialog_openers), asking the close the sheet was registered with.
      def close(label, **attributes)
        view.lc_icon_button(label, icon: "x-mark", **attrs({ class: "lc-sheet-close", data: { slot: "sheet-close", lc_dialog_close: "" } }, attributes))
      end

      def footer(**attributes, &block)
        view.tag.footer(**attrs({ data: { slot: "sheet-footer" } }, attributes), &block)
      end
    end

    class Dialog < Base
      include CustomTrigger

      # What makes an element open the dialog (helpers/dialog runs it from the document).
      attr_reader :wiring

      def initialize(view, id)
        super(view)
        @wiring = { aria: { haspopup: "dialog", controls: id }, data: { lc_dialog_open: id } }
      end

      # The row of actions at the end of the dialog.
      def footer(**attributes, &block)
        view.tag.div(**attrs({ data: { slot: "dialog-footer" } }, attributes), &block)
      end

      # A button that closes the dialog: "Cancel" unless given a label.
      def close(label = nil, **options)
        label ||= view.send(:lc_t, "lostcoords.ui.dialog.cancel")
        view.lc_button(label, **attrs({ variant: :secondary, data: { lc_dialog_close: "", slot: "dialog-close" } }, options))
      end
    end

    class Alert < Base
      def actions(**attributes, &block)
        view.tag.div(**attrs({ data: { slot: "alert-actions" } }, attributes), &block)
      end
    end

    # The parts of a picker panel, top to bottom. Only the body scrolls.
    class PickerPanel < Base
      %w[search tabs body footer].each do |name|
        define_method(name) do |**attributes, &block|
          view.content_tag((name == "footer" ? :footer : :div), view.capture(&block), **attrs({ data: { slot: "picker-panel-#{name}" } }, attributes))
        end
      end
    end

    class Toast < Base
      attr_reader :rendered_action

      # A button or link after the message, such as Undo. Renders nothing where it is called.
      def action(&block)
        @rendered_action = view.tag.span(view.capture(&block), data: { slot: "toast-action" })
        nil
      end
    end

    class Tabs < Base
      Panel = Data.define(:value, :label, :content, :attributes)

      attr_reader :panels

      def initialize(view)
        super
        @panels = []
      end

      # Records a panel; lc_tabs renders the tab list and panels after the block.
      def panel(label, **options, &block)
        Lostcoords::Ui::Tabs.parse(options, :panel) => [ { value: }, attributes ]
        value = (value || label).to_s
        raise ArgumentError, "tab label must not be blank" if label.blank?
        raise ArgumentError, "duplicate tab value: #{value}" if @panels.any? { |panel| panel.value == value }

        @panels << Panel.new(value, label, (view.capture(&block) if block), attributes)
        nil
      end
    end

    class CodeBlock < Base
      Source = Data.define(:label, :value, :icon, :language, :title, :content, :lines, :attributes)

      attr_reader :sources

      def initialize(view, language = nil)
        super(view)
        @language = language
        @sources = []
      end

      # Records a source; lc_code_block renders the header and the panels after the block. The block, if
      # given, turns the source text into the markup that is shown (highlighting); without it the text is shown.
      def source(text, label = nil, **options, &block)
        Lostcoords::Ui::CodeBlock.parse(options, :source) => [ { value:, icon:, language:, title: }, attributes ]
        text = String.new(text.to_s)
        value = (value || label)&.to_s
        raise ArgumentError, "duplicate source value: #{value}" if value && @sources.any? { it.value == value }

        @sources << Source.new(label, value, icon, language || @language, title, (block ? view.capture(text, &block) : text), text.lines.size, attributes)
        nil
      end
    end

    class Collapsible < Base
      attr_reader :summary_content, :summary_attributes

      def initialize(view)
        super
        @summary_attributes = {}
      end

      # Records the summary; lc_collapsible renders it before the content.
      def summary(**attributes, &block)
        @summary_content = view.capture(&block)
        @summary_attributes = attributes
        nil
      end
    end

    class Carousel < Base
      attr_reader :slides

      def initialize(view)
        super
        @slides = []
      end

      # Records a slide; lc_carousel renders the row of slides after the block.
      def slide(**attributes, &block)
        @slides << [ (view.capture(&block) if block), attributes ]
        nil
      end
    end

    class NavList < Base
      def initialize(view, current_path = nil, sidebar_dock: false)
        super(view)
        @current_path = current_path
        @sidebar_dock = sidebar_dock
      end

      # Whether a link it has rendered is the current page.
      def current? = @current.present?

      # A current link's icon turns solid, so the page reads by shape as well as by fill and weight.
      # A block replaces the icon, label and count, as in `nav.link(url) { … }`.
      def link(content = nil, url = nil, **options, &block)
        Lostcoords::Ui::NavList.parse(options, :link) => [ { icon:, current:, count: }, attributes ]
        url = content if block
        raise ArgumentError, "nav link needs a URL" if url.blank?

        current = (:page if on_page?(url)) if current == :auto
        @current ||= current
        body = if block
          view.capture(&block)
        else
          view.send(:lc_label!, content, :label)
          view.safe_join([
            (view.lc_icon(icon, variant: (current ? :solid : :outline)) if icon),
            view.tag.span(content, data: { slot: "nav-list-label" }),
            (view.tag.span(count, data: { slot: "nav-list-count" }) unless count.nil?)
          ].compact)
        end
        defaults = { aria: { current: current.presence&.to_s }, data: { slot: "nav-list-link" } }
        view.tag.li(view.link_to(body, url, **attrs(defaults, attributes)), data: { slot: "nav-list-item" })
      end

      # A titled group of links in a column; it yields the builder too, so a group can be written alone. The list is named with aria-label, not an id, so the
      # same navigation can render twice, as in a sidebar and a phone menu.
      def group(title, **attributes, &block)
        raise ArgumentError, "a vertical dock needs links without groups" if @sidebar_dock
        view.tag.li(**attrs({ data: { slot: "nav-list-group" } }, attributes)) do
          view.safe_join([
            view.tag.span(title, aria: { hidden: true }, data: { slot: "nav-list-group-title" }),
            view.tag.ul(view.capture(self, &block), role: "list", aria: { label: title })
          ])
        end
      end

      private
        # current_path: when the list was given one, else the request's.
        def on_page?(url)
          return view.request.present? && view.current_page?(url) unless @current_path

          url.to_s.sub(/[?#].*/, "") == @current_path.to_s.sub(/[?#].*/, "")
        end
    end

    class Toc < Base
      # A block replaces the text, as in `toc.link("#usage") { … }`: a word card, say. The link takes
      # class: and other attributes as any link does.
      def link(content, url = nil, **options, &block)
        Lostcoords::Ui::Toc.parse(options, :link) => [ { indent: }, attributes ]
        url = content if block
        view.send(:lc_label!, content, :label) unless block
        raise ArgumentError, "toc link needs an anchor URL, such as \"#usage\"" unless url.to_s.match?(/#./)

        defaults = { data: { slot: "toc-link", indent: (true if indent) } }
        view.tag.li(view.link_to(block ? view.capture(&block) : content, url, **attrs(defaults, attributes)), data: { slot: "toc-item" })
      end
    end

    class AppHeader < Base
      # The start of the bar: the logo, usually a link home, or a back button.
      def start(**attributes, &block)
        view.tag.div(**attrs({ data: { slot: "app-header-start" } }, attributes), &block)
      end

      # A row of links with a sliding indicator; yields the lc_nav_list builder. Hide it on phones
      # with class: "max-sm:hidden" when a dock or menu carries the same links.
      def nav(**options, &block)
        view.lc_nav_list(label: view.send(:lc_t, "lostcoords.ui.app_header.navigation"), orientation: :horizontal, **options, &block)
      end

      # Controls at the end of the bar, such as search, a theme switch or an account menu.
      def actions(**attributes, &block)
        view.tag.div(**attrs({ data: { slot: "app-header-actions" } }, attributes), &block)
      end
    end

    class Dock < Base
      # The primary destinations, each icon above its label; yields the lc_nav_list builder.
      def nav(**options, &block)
        view.lc_nav_list(orientation: :horizontal, dock_until: false, **options, &block)
      end

      # A round button at the end of the dock whose actions fan out above it. It yields a builder:
      # `menu.action "New note", icon: "pencil-square"`.
      def menu(**options, &block)
        Lostcoords::Ui::Dock.parse(options, :menu) => [ { label:, icon:, id: }, attributes ]
        view.send(:lc_label!, label, :label)
        raise ArgumentError, "dock menu needs a block" unless block

        id ||= "#{label.parameterize.presence || 'dock'}-menu"
        actions = view.capture(DockMenu.new(view), &block)
        wiring = Lostcoords::Ui::Panel::WIRING[:menu]
        trigger = { type: "button", class: view.send(:lc_glass_classes, :disc), aria: { label: label, haspopup: "menu", expanded: false, controls: id },
          data: { slot: "dock-button" } }
        view.tag.div(**attrs({ class: "lc-panel-host", data: { slot: "dock-menu", **wiring[:host] } }, attributes)) do
          view.safe_join([
            # A press on the scrim closes the menu. It is no part of the menu: Escape and the button close it too.
            view.tag.div(aria: { hidden: true }, data: { slot: "dock-scrim", lc_menu_close: "" }),
            view.tag.button(view.lc_icon(icon), **trigger),
            view.tag.div(actions, id: id, popover: "manual", role: "menu", aria: { label: label }, data: { slot: "dock-actions", side: "top", align: "end" })
          ])
        end
      end

      # A round button at the end of the dock that does one thing: a link with href:, or a button.
      def action(label, **options)
        Lostcoords::Ui::Dock.parse(options, :action) => [ { icon:, href: }, attributes ]
        view.send(:lc_label!, label, :label)
        defaults = { class: view.send(:lc_glass_classes, :disc), aria: { label: label }, data: { slot: "dock-button" } }
        content = view.lc_icon(icon)
        href ? view.link_to(content, href, **attrs(defaults, attributes)) : view.tag.button(content, **attrs(defaults.merge(type: "button"), attributes))
      end
    end

    class DockMenu < Base
      def initialize(view)
        super
        @count = 0
      end

      # An action that fans out above the dock's button; pass data: { action: "…" } for your
      # controller. The menu closes when it is chosen.
      def action(label, **options)
        Lostcoords::Ui::Dock.parse(options, :menu_action) => [ { icon:, href:, primary: }, attributes ]
        view.send(:lc_label!, label, :label)
        @count += 1
        defaults = { role: "menuitem", tabindex: -1, style: "--_lc-dock-action-index: #{@count}", data: { slot: "dock-action", primary: (true if primary) } }
        content = view.safe_join([
          view.tag.span(label, data: { slot: "dock-action-label" }),
          view.tag.span(view.lc_icon(icon), class: view.send(:lc_glass_classes, :disc), data: { slot: "dock-action-icon" })
        ])
        href ? view.link_to(content, href, **attrs(defaults, attributes)) : view.tag.button(content, **attrs(defaults.merge(type: "button"), attributes))
      end
    end

    class Panel < Base
      include CustomTrigger

      def initialize(view, wiring)
        super(view)
        @wiring = wiring
      end

      # Your own element as the trigger of a menu or popover, in place of the default one:
      # `popover.trigger { |attrs| tag.button "Pay", **attrs }`. attrs wire it to the panel.
      def trigger(**attributes, &block) = super
    end

    # The parts of lc_table. Sorting is the server's: a sort header links to the page with the
    # request's own query and the column's sort. Selection is the browser's: each row's checkbox
    # belongs to the actions bar's form (form=), so a submit button there sends the selected values.
    class Table < Base
      attr_reader :id, :checked, :selectable, :rendered_actions, :matching, :matching_name

      def initialize(view, id, sort:, select_name:)
        super(view)
        @id = id
        @sort_param, @direction_param, @page_param = sort
        @select_name = select_name
        @checked = 0
        @selectable = false
      end

      # A column header that links to the page sorted by key: in first: order (ascending unless
      # given), and the other way while it is the sort; with direction:, always in that order. The
      # sorted column has aria-sort and an arrow.
      def sort(label, key, **options)
        Lostcoords::Ui::Table.parse(options, :sort) => [ { default:, first:, direction: only }, attributes ]
        view.send(:lc_label!, label, :label)
        direction = current_direction(key.to_s, default, only)
        following = only || { asc: :desc, desc: :asc }.fetch(direction, first)
        query = view.request&.query_parameters.to_h.except(*[ @page_param ].compact)
        query = query.merge(@sort_param => key.to_s, @direction_param => following.to_s)
        icon = { asc: "arrow-up", desc: "arrow-down" }.fetch(direction, "chevron-up-down")
        link = view.link_to("#{view.request&.path}?#{query.to_query}", data: { slot: "table-sort" }) do
          view.safe_join([ view.tag.span(label), view.lc_icon(icon, variant: :micro) ])
        end
        aria_sort = { asc: "ascending", desc: "descending" }[direction]
        view.tag.th(link, **attrs({ scope: "col", aria: { sort: aria_sort } }, attributes))
      end

      # The header cell whose checkbox selects every row that shows, and clears them all once they
      # are; it is mixed while some are. matching: is how many rows match on every page together:
      # with every row shown selected, the bar offers to select them all.
      def select_all(**options)
        Lostcoords::Ui::Table.parse(options, :select_all) => [ { matching:, matching_name: }, attributes ]
        raise ArgumentError, "matching: is a count of rows, 0 or more" if matching&.negative?

        @matching = matching
        @matching_name = matching_name
        @selectable = true
        box = { aria: { label: view.send(:lc_t, "lostcoords.ui.table.select_all") } }
        view.tag.th(view.lc_checkbox(nil, **box), **attrs({ scope: "col", data: { slot: "table-select" } }, attributes))
      end

      # The cell with a row's checkbox. Shift-click selects the rows between it and the last one.
      def select(value, **options)
        Lostcoords::Ui::Table.parse(options, :select) => [ { label:, checked: }, attributes ]
        view.send(:lc_label!, label, :label)
        @selectable = true
        @rows = true
        @checked += 1 if checked
        box = { name: @select_name, value: value, checked: checked, unchecked_value: nil, form: actions_form,
          aria: { label: view.send(:lc_t, "lostcoords.ui.table.select", label: label) } }
        view.tag.td(view.lc_checkbox(nil, **box), **attrs({ data: { slot: "table-select" } }, attributes))
      end

      # The bar's form, which every row's checkbox belongs to. Call it before the rows: they name
      # the form. Renders nothing where it is called; the bar follows the table.
      def actions(url, **attributes, &block)
        raise ArgumentError, "table actions need a block with the submit buttons" unless block
        raise ArgumentError, "call table.actions before the rows: each row's checkbox names its form" if @rows

        @selectable = true
        @actions = true
        form = attrs({ id: "#{@id}-actions", data: { slot: "table-actions" } }, attributes)
        @rendered_actions = view.form_with(url: url, **form, &block)
        nil
      end

      # The id of the bar's form, which the rows' checkboxes name; nil without table.actions.
      def actions_form = ("#{@id}-actions" if @actions)

      private
        # A one-way column is sorted its own way whatever the request says.
        def current_direction(key, default, only)
          params = view.request&.query_parameters.to_h
          sorted = params[@sort_param].presence
          return (default if sorted.nil?) unless sorted == key
          return only if only

          params[@direction_param] == "desc" ? :desc : :asc
        end
    end

    class DescriptionList < Base
      def item(term, content = nil, **attributes, &block)
        view.tag.div(**attrs({ data: { slot: "description-list-item" } }, attributes)) do
          view.safe_join([
            view.tag.dt(term, data: { slot: "description-list-term" }),
            view.tag.dd(block ? view.capture(&block) : content, data: { slot: "description-list-detail" })
          ])
        end
      end
    end

    class Stepper < Base
      Step = Data.define(:title, :value, :href, :attributes)

      attr_reader :steps

      def initialize(view)
        super
        @steps = []
      end

      # Records a step; lc_stepper renders the list after the block.
      def step(title, **options)
        Lostcoords::Ui::Stepper.parse(options, :step) => [ { value:, href: }, attributes ]
        view.send(:lc_label!, title, :title)
        @steps << Step.new(title, (value || title).to_s, href, attributes)
        nil
      end
    end

    class Reorder < Base
      Item = Data.define(:title, :value, :subtitle, :icon, :draggable, :content, :row, :attributes)

      attr_reader :items

      def initialize(view, instructions)
        super(view)
        @instructions = instructions
        @items = []
        @handles = 0
      end

      # Records an item; lc_reorder renders the list after the block. A block that calls handle is
      # the whole row.
      def item(title, **options, &block)
        Lostcoords::Ui::Reorder.parse(options, :item) => [ { value:, subtitle:, icon:, draggable: }, attributes ]
        view.send(:lc_label!, title, :title)
        @title, @placed = title, false
        content = view.capture(self, &block) if block
        @items << Item.new(title, value, subtitle, icon, draggable, content, @placed, attributes)
        nil
      ensure
        @title = nil
      end

      # The item's handle, where a row of the caller's own puts it: call it inside list.item's block.
      def handle(**attributes)
        raise ArgumentError, "list.handle goes inside a list.item block, once" if @title.nil? || @placed
        @placed = true
        handle_for(@title, attributes)
      end

      # The button that drags or picks up an item, named by its title. The first is the list's one
      # Tab stop.
      def handle_for(title, attributes = {})
        first = @handles.zero?
        @handles += 1
        view.lc_icon_button(view.send(:lc_t, "lostcoords.ui.reorder.handle", item: title), icon: "bars-2", size: :sm,
          **attrs({ tabindex: (first ? 0 : -1), aria: { describedby: @instructions }, data: { slot: "reorder-handle" } }, attributes))
      end
    end

    class FormSteps < Base
      Step = Data.define(:title, :label, :hint, :skip_if, :ready_if, :content, :attributes)

      attr_reader :steps

      def initialize(view)
        super
        @steps = []
      end

      # Records a step and its fields; lc_form_steps renders the fieldsets after the block.
      def step(title, **options, &block)
        Lostcoords::Ui::FormSteps.parse(options, :step) => [ { label:, hint:, skip_if:, ready_if: }, attributes ]
        view.send(:lc_label!, title, :title)
        @steps << Step.new(title, label || title, hint, skip_if, ready_if, (view.capture(self, &block) if block), attributes)
        nil
      end

      # What the field named name holds, as a person reads it, filled in as each step shows: a
      # choice's label, an option's text, the text typed. Empty until then, and without JavaScript.
      def echo(name, **options)
        Lostcoords::Ui::FormSteps.parse(options, :echo) => [ { blank:, filled: }, attributes ]
        view.send(:lc_label!, name, :name)
        view.tag.span(**attrs({ data: { slot: "form-steps-echo", lc_echo: name, lc_echo_blank: blank, lc_echo_filled: filled } }, attributes))
      end
    end

    class SnapSheet < Base
      # The part that scrolls once the sheet is open fully; below that a drag on it moves the sheet.
      def body(**attributes, &block)
        view.tag.div(**attrs({ class: "lc-snap-sheet-body", data: { slot: "snap-sheet-body" } }, attributes), &block)
      end
    end
  end
end
