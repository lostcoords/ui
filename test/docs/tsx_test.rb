require "test_helper"

# The TSX tab: DocsTsx reads each ERB example as TSX for @lostcoords/ui/jsx. packages/ui/jsx/docs_examples.test.tsx
# renders every TSX through the components and holds it to the HTML the ERB writes.
class TsxTest < ActionDispatch::IntegrationTest
  include DocsPages

  def tsx(erb) = DocsTsx.from(erb)

  test "a helper is its component, an option a camelCase prop, a symbol a string and the content the children" do
    assert_equal %(<LcButton variant="secondary" iconPosition="end" icon="plus" block>Save</LcButton>),
      tsx(%(<%= lc_button "Save", variant: :secondary, icon_position: :end, icon: "plus", block: true %>)).source
    assert_equal %(<LcButtonLinkTo url="/search" size="lg">Start</LcButtonLinkTo>), tsx(%(<%= lc_button_link_to "Start", "/search", size: :lg %>)).source
    assert_equal %(<LcIconButton label="Undo" icon="arrow-uturn-left" hx-post="/deck/undo" />), tsx(%(<%= lc_icon_button "Undo", icon: "arrow-uturn-left", "hx-post": "/deck/undo" %>)).source
  end

  test "data and aria hashes are attributes, and a block's content is its children" do
    result = tsx(%(<%= lc_card class: "w-full", data: { lc_x: "1" } do %>\n  <p>Hi <b>there</b></p>\n  <%= lc_badge "New", aria: { label: "Fresh" } %>\n<% end %>))
    assert_equal %(<LcCard class="w-full" data-lc-x="1">\n  <p>Hi <b>there</b></p>\n  <LcBadge aria-label="Fresh">New</LcBadge>\n</LcCard>), result.source
  end

  test "a captured block supplies one TSX prop even when it contains siblings" do
    result = tsx(<<~ERB)
      <% actions = capture do %>
        <%= lc_button "Save" %>
        <%= lc_button "Cancel" %>
      <% end %>
      <%= lc_section title: "Projects", actions: actions do %>
        <p>Overview</p>
      <% end %>
    ERB
    assert_equal <<~TSX.strip, result.source
      const actions = (
        <>
          <LcButton>Save</LcButton>
          <LcButton>Cancel</LcButton>
        </>
      )

      <LcSection title="Projects" actions={actions}>
        <p>Overview</p>
      </LcSection>
    TSX
  end

  test "a block that yields a builder holds its parts, written as static members of the component" do
    result = tsx(%(<%= lc_dialog id: "d", title: "Delete" do |dialog| %>\n  <p>Sure?</p>\n  <%= dialog.footer do %><%= dialog.close "Stay" %><% end %>\n<% end %>))
    assert_includes result.source, '<LcDialog.Close label="Stay" />'
    assert_includes result.source, "<LcDialog.Footer>"
    refute_includes result.source, "=>"
  end

  test "nested parts belong to the builder that yielded them, whatever the block variable is called" do
    result = tsx(<<~ERB)
      <%= lc_dock do |bar| %>
        <%= bar.action "Search", icon: "magnifying-glass" %>
        <%= bar.menu label: "Create" do |actions| %>
          <%= actions.action "Note", icon: "plus", primary: true %>
        <% end %>
        <%= bar.nav label: "Sections" do |links| %>
          <%= links.link "Home", "/" %>
        <% end %>
      <% end %>
    ERB
    assert_includes result.source, '<LcDock.Action label="Search"'
    assert_includes result.source, '<LcDock.MenuAction label="Note"'
    assert_includes result.source, '<LcNavList.Link url="/">Home</LcNavList.Link>'
  end

  test "the public reference keeps Rails builder methods and TSX members distinct" do
    components = DocsReference.components.index_by { it[:name] }
    dock = components.fetch(:lc_dock)
    assert_equal %w[dock.action dock.menu dock.nav menu.action], dock[:parts].pluck(:name).sort
    tsx = dock.dig(:renderers, :tsx)
    signatures = tsx[:parts].to_h { [ it[:name], it[:signature] ] }
    assert_equal %w[LcDock.Action LcDock.Menu LcDock.MenuAction LcDock.Nav], signatures.keys.sort
    assert_includes tsx[:signature], "<LcDock.Menu><LcDock.MenuAction /></LcDock.Menu>"
    assert_includes signatures.fetch("LcDock.MenuAction"), "<LcDock.MenuAction label icon href? primary={false}"
    assert_equal %w[LcNavList.Group LcNavList.Link], components.dig(:lc_nav_list, :renderers, :tsx, :parts).pluck(:name).sort
    assert_includes components.dig(:lc_picker_panel, :renderers, :tsx, :signature), "<LcPickerPanel.Body />"
    assert_includes components.dig(:lc_dialog, :renderers, :tsx, :signature), "<LcDialog.Trigger />"
    assert_includes components.dig(:lc_menu, :renderers, :tsx, :signature), "<LcMenu.Trigger />"
  end

  test "an example with Rails-only Ruby has no TSX, and says what" do
    assert_match(/no_such_path/, tsx(%(<%= lc_button_link_to "Go", no_such_path %>)).blocked)
    assert_match(/Turbo only/, DocsTsx.turbo_only(%(<%= turbo_frame_tag "x" %>)))
    assert_includes tsx(%(<%= lc_lazy_frame "x", src: "/x", poll: "15s" %>)).source, '<LcLazyFrame id="x" src="/x" poll="15s" />'
    assert_match(/Ruby that is not a helper call/, tsx(%(<% count += 1 %>)).blocked)
    assert_match(/Rails only/, DocsTsx.rails_only(%(<%= lc_split_button "Add" %>)))
  end

  test "every example has a TSX spelling unless only Rails or Turbo can run it, and says so" do
    results = Showcase.sections.flat_map { |section| section.examples.map { it.tsx(id: "x") } }
    results.reject(&:available?).each { assert_match(/\A(Turbo|Rails) only: /, it.blocked) }
    assert_operator results.count(&:available?), :>, results.size - 8
  end

  test "an example written with Turbo markup gets no automatic TSX, since TypeScript apps run under htmx" do
    [ %(<turbo-frame id="x"></turbo-frame>), %(<%= lc_button_link_to "Go", "/x", data: { turbo_frame: "x" } %>),
      %(<%= lc_button_to "Go", "/x", form_attributes: { data: { turbo_confirm: "Sure?" } } %>), %(<%= turbo_stream.append "x" %>),
      %(<div data-turbo-permanent></div>) ].each do |erb|
      result = tsx(erb)
      assert_nil result.source, erb
      assert_match(/\ATurbo only: /, result.blocked)
    end
    assert tsx(%(<%# Turbo is named in a comment only %>\n<%= lc_button "Save" %>)).available?
  end

  # confirm_dialog is the one example whose TSX names Turbo: hx-confirm asks through the kit's dialog, which reads its
  # description, accept button and phrase from the same data-turbo-confirm-* attributes on both hosts (doc/guides/htmx.md).
  test "no example's TSX is written for Turbo" do
    Showcase.sections.flat_map(&:examples).each do |example|
      source = example.tsx(id: "x").source or next
      source = source.gsub(/data-turbo-confirm-[\w*]+/, "") if example.specimen == :confirm_dialog
      refute_match(/turbo/i, source, "#{example.specimen}'s TSX is written for Turbo")
    end
  end

  test "an option's description is spelled for the tab" do
    assert_equal %(Which side: "end", with iconPosition and LcButton), DocsTsx.prose("Which side: :end, with icon_position: and lc_button")
  end

  test "a component page shows both spellings, and the props table for each" do
    page = docs_page(component_path(component: :button, format: :html))

    assert_select page, "[data-host-source=rails] [data-language=erb]", minimum: 1
    assert_select page, "[data-host-source=typescript] [data-language=tsx]", minimum: 1
    assert_select page, "#example-0-code-1-code", text: /<LcButton>Create project<\/LcButton>/
    assert_select page, "#usage-code-1-code", text: /import \{ LcButton \} from "@lostcoords\/ui\/jsx"/
    assert_select page, "[data-host-panel=typescript] td", text: "iconPosition"
    assert_select page, "[data-host-panel=rails] td", text: "icon_position"
    assert_select page, "script", text: /lostcoords-ui:host/
    assert_select page, "html[data-host=rails]"
    assert_select page, "header [data-host-switch=picker]", count: 0
  end
end
