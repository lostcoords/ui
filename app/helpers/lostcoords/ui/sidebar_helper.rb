module Lostcoords::Ui
  module Sidebar
    extend Component
  end

  module SidebarHelper
    # The same panel sits beside the workspace or moves into the drawer on a narrow screen.
    # Mark a button in the panel with data-lc-sidebar-toggle to close it and one in the workspace to open it.
    def lc_sidebar(**options, &block)
      Sidebar.parse(options) => [ { id:, label:, panel:, drawer: } => look, attributes ]
      lc_label!(id, :id)
      lc_label!(label, :label)

      tag.div(**lc_root(Sidebar, look, attributes, { id:, data: { controller: "lc-sidebar" } })) do
        safe_join([
          (lc_sheet(id: "#{id}-drawer", edge: :start, aria: { label: }) if drawer),
          tag.aside(panel, id: "#{id}-panel", aria: { label: }, **lc_piece(Sidebar, :panel, look)),
          tag.div(**lc_piece(Sidebar, :workspace, look), &block)
        ].compact)
      end
    end
  end
end
