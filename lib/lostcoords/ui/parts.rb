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

        # A ported part's attributes: the caller's add to the part's own.
        def attrs(defaults, attributes)
          view.send(:lc_attributes, defaults, attributes)
        end

        def merge(defaults, attributes)
          view.send(:lc_legacy_attributes, defaults, attributes)
        end

        def slot(name, attributes, defaults = {})
          merge(defaults.merge(data: { slot: name }), attributes)
        end

        def part(tag_name, name, classes, attributes, &block)
          view.content_tag(tag_name, slot(name, attributes, class: classes), &block)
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
    # The footer sits last in an inset-padded scroller and bleeds to its edges, clearing the home indicator.
    class Sheet < Base
      SURFACE = "sticky z-sticky bg-(--lc-sheet-bg,var(--popover))"

      # Every phone sheet closes from a 44px ✕ at its header's start.
      CLOSE = "max-sm:absolute max-sm:start-3 max-sm:top-1.5 max-sm:size-11 max-sm:bg-muted max-sm:[&_svg]:size-5"

      def header(**attributes, &block)
        part(:header, "sheet-header", "#{SURFACE} top-0 flex min-h-14 shrink-0 items-center", attributes, &block)
      end

      # Goes in the header. From sm up it is a plain icon button, placed by the caller.
      def close(label, **attributes)
        view.lc_icon_button(label, **slot("sheet-close", attributes, class: CLOSE)) { view.lc_icon("x-mark", **{ aria: { hidden: true } }) }
      end

      def footer(**attributes, &block)
        part(:footer, "sheet-footer", "#{SURFACE} bottom-0 -mx-inset flex flex-wrap items-center justify-end gap-related " \
          "px-inset pt-3 pb-[max(env(safe-area-inset-bottom),--spacing(3))]", attributes, &block)
      end
    end

    class Dialog < Base
      include CustomTrigger

      attr_reader :header_actions

      def initialize(view, id, close_action = "lc-dialog#close")
        super(view)
        @id = id
        @close_action = close_action
        @wiring = { aria: { haspopup: "dialog", controls: id }, data: { action: "lc-dialog#open" } }
      end

      # Content placed in the header, before the close button. Renders nothing where it is called.
      def actions(&block)
        @header_actions = view.capture(&block)
        nil
      end

      def footer(**attributes, &block)
        part(:div, "dialog-footer", "flex flex-wrap items-center justify-end gap-related", attributes, &block)
      end

      def close(label = nil, variant: :secondary, **attributes)
        label ||= view.send(:lc_t, "lostcoords.ui.dialog.cancel")
        view.lc_button(label, variant: variant, **merge({ data: { action: @close_action, slot: "dialog-close" } }, attributes))
      end
    end

    class Alert < Base
      def actions(**attributes, &block)
        view.tag.div(**attrs({ data: { slot: "alert-actions" } }, attributes), &block)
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
      def panel(label, value: nil, **attributes, &block)
        value = (value || label).to_s
        raise ArgumentError, "tab label must not be blank" if label.blank?
        raise ArgumentError, "duplicate tab value: #{value}" if @panels.any? { |panel| panel.value == value }

        @panels << Panel.new(value, label, (view.capture(&block) if block), attributes)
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

    class NavList < Base
      # current: marks the page the reader is on with aria-current="page"; left out, the link is
      # current when its URL is the page's. A current link's icon turns solid, so the page reads by
      # shape as well as by fill and weight. icon: names an icon before the label and count: shows a
      # muted number after it; a block replaces them, as in `nav.link(url) { … }`.
      def link(label = nil, url = nil, icon: nil, current: :auto, count: nil, **attributes, &block)
        url = label if block
        raise ArgumentError, "nav link needs a URL" if url.blank?

        current = view.request.present? && view.current_page?(url) if current == :auto
        content = if block
          view.capture(&block)
        else
          view.send(:lc_label!, label, :label)
          view.safe_join([
            (view.lc_icon(icon, variant: (current ? :solid : :outline)) if icon),
            view.tag.span(label, data: { slot: "nav-label" }),
            (view.tag.span(count, data: { slot: "nav-count" }) unless count.nil?)
          ].compact)
        end
        defaults = { aria: { current: ("page" if current) }, data: { slot: "nav-link", lc_nav_target: "link", action: "lc-nav#select" } }
        view.tag.li(view.link_to(content, url, **attrs(defaults, attributes)), data: { slot: "nav-item" })
      end

      # A titled group of links in a column. The list is named with aria-label, not an id, so the
      # same navigation can render twice, as in a sidebar and a phone menu.
      def group(title, **attributes, &block)
        view.tag.li(**attrs({ data: { slot: "nav-group" } }, attributes)) do
          view.safe_join([
            view.tag.span(title, aria: { hidden: true }, data: { slot: "nav-group-title" }),
            view.tag.ul(view.capture(&block), role: "list", aria: { label: title })
          ])
        end
      end
    end

    class Toc < Base
      # url: an in-page anchor such as "#usage". indent: true nests the entry under the one above it.
      def link(label, url, indent: false, **attributes)
        view.send(:lc_label!, label, :label)
        raise ArgumentError, "toc link needs an anchor URL, such as \"#usage\"" unless url.to_s.match?(/#./)

        defaults = { data: { slot: "toc-link", indent: (true if indent), lc_toc_target: "link", action: "lc-toc#select" } }
        view.tag.li(view.link_to(label, url, **attrs(defaults, attributes)), data: { slot: "toc-item" })
      end
    end

    class AppHeader < Base
      # The start of the bar: the logo, usually a link home, or a back button.
      def start(**attributes, &block)
        view.tag.div(**attrs({ data: { slot: "app-header-start" } }, attributes), &block)
      end

      # A row of links with a sliding indicator; yields the lc_nav_list builder. Hide it on phones
      # with class: "max-sm:hidden" when a dock or menu carries the same links.
      def nav(label: view.send(:lc_t, "lostcoords.ui.app_header.navigation"), **attributes, &block)
        view.lc_nav_list(label: label, layout: :row, **attributes, &block)
      end

      # Controls at the end of the bar, such as search, a theme switch or an account menu.
      def actions(**attributes, &block)
        view.tag.div(**attrs({ data: { slot: "app-header-actions" } }, attributes), &block)
      end
    end

    class Dock < Base
      # The primary destinations, each icon above its label; yields the lc_nav_list builder.
      def nav(label:, **attributes, &block)
        view.lc_nav_list(label: label, layout: :row, dock: true, **attrs({ class: view.send(:lc_glass_classes, :panel, :thick) }, attributes), &block)
      end

      # A round button at the end of the dock whose actions fan out above it. It yields a builder:
      # `menu.action "New note", icon: "pencil-square"`.
      def menu(label:, icon: "plus", id: nil, **attributes, &block)
        view.send(:lc_label!, label, :label)
        raise ArgumentError, "dock menu needs a block" unless block

        id ||= "#{label.parameterize.presence || 'dock'}-menu"
        actions = view.capture(DockMenu.new(view), &block)
        trigger = { type: "button", class: view.send(:lc_glass_classes, :disc, :thick), aria: { label: label, haspopup: "menu", expanded: false, controls: id },
          data: { slot: "dock-button", lc_menu_target: "trigger", action: "lc-menu#toggle" } }
        view.tag.div(**attrs({ class: "lc-panel-host", data: { slot: "dock-menu", controller: "lc-menu" } }, attributes)) do
          view.safe_join([
            # A press on the scrim closes the menu. It is no part of the menu: Escape and the button close it too.
            view.tag.div(aria: { hidden: true }, data: { slot: "dock-scrim", action: "click->lc-menu#close" }),
            view.tag.button(view.lc_icon(icon), **trigger),
            view.tag.div(actions, id: id, popover: "manual", role: "menu", aria: { label: label }, data: { slot: "dock-actions", side: "top", align: "end", lc_menu_target: "popover" })
          ])
        end
      end

      # A round button at the end of the dock that does one thing: a link with href:, or a button.
      def action(label, icon:, href: nil, **attributes)
        view.send(:lc_label!, label, :label)
        defaults = { class: view.send(:lc_glass_classes, :disc, :thick), aria: { label: label }, data: { slot: "dock-button" } }
        content = view.lc_icon(icon)
        href ? view.link_to(content, href, **attrs(defaults, attributes)) : view.tag.button(content, **attrs(defaults.merge(type: "button"), attributes))
      end
    end

    class DockMenu < Base
      def initialize(view)
        super
        @count = 0
      end

      # An action that fans out above the dock's button: a link with href:, or a button; pass
      # data: { action: "…" } for your controller. primary: true fills the main one. The menu closes
      # after it runs.
      def action(label, icon:, href: nil, primary: false, **attributes)
        view.send(:lc_label!, label, :label)
        @count += 1
        defaults = { role: "menuitem", tabindex: -1, style: "--lc-dock-action-index: #{@count}", data: { slot: "dock-action", primary: (true if primary), action: "click->lc-menu#close" } }
        content = view.safe_join([
          view.tag.span(label, data: { slot: "dock-action-label" }),
          view.tag.span(view.lc_icon(icon), class: view.send(:lc_glass_classes, :disc, :thick), data: { slot: "dock-action-icon" })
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
    end

    class DescriptionList < Base
      def item(term, detail = nil, **attributes, &block)
        view.tag.div(**attrs({ data: { slot: "description-item" } }, attributes)) do
          view.safe_join([
            view.tag.dt(term, data: { slot: "description-term" }),
            view.tag.dd(block ? view.capture(&block) : detail, data: { slot: "description-detail" })
          ])
        end
      end
    end
  end
end
