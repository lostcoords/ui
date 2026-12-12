module Lostcoords::Ui
  module DocsShell
    extend Component
    component classes: %w[lc-docs-shell], controllers: %w[lc-scroll-keeper],
      slots: %w[docs-shell docs-shell-contents docs-shell-main docs-shell-menu docs-shell-page docs-shell-sidebar],
      variables: %w[--lc-docs-shell-contents-width --lc-docs-shell-sidebar-width]
    element :div
    option :navigation, "The sidebar, usually lc_nav_list; below lg it fills a menu above the page", required: true
    option :contents, "The column beside the page from xl, usually lc_toc; it stacks whatever you pass, such as a toc above a list of related pages"
    option :menu_label, "Names the menu that holds the navigation below lg", default: -> { Support.t("lostcoords.ui.docs_shell.menu") }
    option :sidebar_label, "Names the sidebar", default: -> { Support.t("lostcoords.ui.docs_shell.sidebar") }
    option :main_attributes, "Attributes for the <main>, such as a max width for a reading page", default: {}
    removed :main, "use main_attributes:", "0.20.0"
    aria "<aside>", "Each sidebar, named and in the Tab order, so the keyboard can scroll it"
  end

  module DocsShellHelper
    # A documentation page: a sidebar of pages, the page, and a contents column. Below lg the
    # sidebar's navigation moves into a menu above the page, and the contents column shows from xl.
    # The sidebar and the contents stay in view as the page scrolls, below the app header's
    # --lc-sticky-offset, and the sidebar keeps its scroll position from page to page.
    def lc_docs_shell(**options, &block)
      DocsShell.parse(options) => [ { navigation:, contents:, menu_label:, sidebar_label:, main_attributes: }, attributes ]
      lc_label!(menu_label, :menu_label)
      lc_label!(sidebar_label, :sidebar_label)
      raise ArgumentError, "lc_docs_shell needs navigation:" if navigation.blank?
      raise ArgumentError, "lc_docs_shell needs a block" unless block

      menu = tag.div(lc_collapsible(title: menu_label, indicator: :chevron, variant: :plain) { navigation }, data: { slot: "docs-shell-menu" })
      main = tag.main(**lc_attributes({ id: "main", tabindex: -1, data: { slot: "docs-shell-main" } }, main_attributes)) do
        safe_join([ menu, tag.div(capture(&block), data: { slot: "docs-shell-page" }) ])
      end
      sidebar = tag.aside(navigation, tabindex: 0, aria: { label: sidebar_label },
        data: { slot: "docs-shell-sidebar", controller: "lc-scroll-keeper", lc_scroll_keeper_key_value: "lc-docs-shell" })

      tag.div(**lc_attributes({ class: "lc-docs-shell", data: { slot: "docs-shell" } }, attributes)) do
        safe_join([ sidebar, main, (tag.aside(contents, data: { slot: "docs-shell-contents" }) if contents.present?) ].compact)
      end
    end
  end
end
