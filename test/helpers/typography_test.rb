require "test_helper"

module Lostcoords::Ui
  class TypographyTest < HelperTest
    test "heading level controls semantics independently of visual size" do
      heading = fragment(view.lc_heading("Balances", level: 1, size: :subheading)).at_css("h1")
      assert_equal %w[lc-heading lc-heading--subheading], heading["class"].split
      assert_equal "lc-heading", fragment(view.lc_heading("Balances")).at_css("h2")["class"]
      assert_equal %w[lc-heading lc-heading--display], fragment(view.lc_heading("Balances", size: "display", level: 3)).at_css("h3")["class"].split
    end

    test "heading content is escaped, blocks are captured and attributes are preserved" do
      heading = fragment(view.lc_heading("<Projects>", id: "projects", class: "truncate", data: { test: "heading" })).at_css("h2#projects")
      assert_equal "<Projects>", heading.text
      assert_equal %w[lc-heading truncate], heading["class"].split
      assert_equal "heading", heading["data-test"]
      assert_equal "Team", render("<%= lc_heading(level: 3) do %><span>Team</span><% end %>").at_css("h3 > span").text
    end

    test "a heading can render as another element" do
      amount = fragment(view.lc_heading("¥1,200", as: :span, size: :title)).at_css("span")
      assert_equal %w[lc-heading lc-heading--title], amount["class"].split
      assert fragment(view.lc_heading("Total", as: :dt)).at_css("dt.lc-heading")
    end

    test "text is a paragraph with a size and a tone" do
      text = fragment(view.lc_text("Saved <b>")).at_css("p")
      assert_equal "lc-text", text["class"]
      assert_equal "Saved <b>", text.text

      note = fragment(view.lc_text("Overdue", size: :small, tone: :destructive, class: "text-pretty")).at_css("p")
      assert_equal %w[lc-text lc-text--small lc-text--destructive text-pretty], note["class"].split
      Text.values(:tone).each { |tone| assert view.lc_text("x", tone: tone).present? }
      assert_equal %w[lc-text lc-text--eyebrow lc-text--muted], fragment(view.lc_text("New", size: :eyebrow, tone: :muted)).at_css("p")["class"].split
    end

    test "text can render as another element and capture markup" do
      assert fragment(view.lc_text("Owner", as: :span, size: :label)).at_css("span.lc-text--label")
      assert fragment(view.lc_text("Members", as: :h3)).at_css("h3.lc-text")
      assert_equal "now", render("<%= lc_text(as: :dd, id: \"when\") do %><time>now</time><% end %>").at_css("dd#when > time").text
    end

    test "typography rejects unknown roles and unsafe heading levels" do
      assert_raises(ArgumentError) { view.lc_heading("x", size: :body) }
      assert_raises(ArgumentError) { view.lc_heading("x", level: 0) }
      assert_raises(ArgumentError) { view.lc_heading("x", level: "2") }
      assert_raises(ArgumentError) { view.lc_text("x", size: :heading) }
      assert_raises(ArgumentError) { view.lc_text("x", tone: :neutral) }
      assert_raises(ArgumentError) { view.lc_text("x", trim: true) }
    end

    test "anchored headings link to their target" do
      heading = fragment(view.lc_heading("Usage <b>", id: "usage", anchor: true)).at_css("h2#usage")
      assert_equal %w[lc-heading lc-anchor-target], heading["class"].split
      assert_equal "#usage", heading.at_css("a.lc-anchor")["href"]
      assert_equal "Usage <b>", heading.at_css("a").text

      linked = fragment(view.lc_heading("Sizes", level: 3, anchor: "example-1")).at_css("h3")
      assert_nil linked["id"]
      assert_equal "lc-heading", linked["class"]
      assert_equal "#example-1", linked.at_css("a")["href"]
      assert_raises(ArgumentError) { view.lc_heading("Usage", anchor: true) }
    end

    test "headings take a tone and a size from a breakpoint up" do
      heading = fragment(view.lc_heading("+¥1,200", as: :span, tone: :success, size_from: { sm: :title, lg: "display" })).at_css("span")
      assert_equal %w[lc-heading lc-heading--success lc-heading--sm-title lc-heading--lg-display], heading["class"].split
      assert_equal "lc-heading", fragment(view.lc_heading("x", tone: :default)).at_css("h2")["class"]
      assert_raises(ArgumentError) { view.lc_heading("x", tone: :neutral) }
      assert_raises(ArgumentError) { view.lc_heading("x", size_from: { xl: :title }) }
      assert_raises(ArgumentError) { view.lc_heading("x", size_from: { sm: :body }) }
      assert_raises(ArgumentError) { view.lc_heading("x", size_from: :title) }
    end

    test "text on the primary fill has a tone" do
      assert_equal %w[lc-text lc-text--on-primary], fragment(view.lc_text("Hi", tone: :on_primary)).at_css("p")["class"].split
    end
  end
end
