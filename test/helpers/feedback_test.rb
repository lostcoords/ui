require "test_helper"

module Lostcoords::Ui
  class FeedbackTest < HelperTest
    test "an alert rests at the default tone, shows its tone's icon, and a destructive one interrupts" do
      note = fragment(view.lc_alert("Changes apply tomorrow.")).at_css("[data-slot=alert]")
      assert_equal [ %w[lc-alert lc-alert--default], "status" ], [ note["class"].split, note["role"] ]

      alert = fragment(view.lc_alert("<b>Card declined</b>", tone: :destructive, data: { test: "alert" })).at_css("[data-slot=alert]")
      assert_equal %w[lc-alert lc-alert--destructive], alert["class"].split
      assert_equal "alert", alert["role"]
      assert_equal "alert", alert["data-test"]
      assert_equal "<b>Card declined</b>", alert.at_css("[data-slot=alert-description]").text
      assert_equal "true", alert.at_css("svg[data-slot=alert-icon]")["aria-hidden"]
      Alert.values(:tone).each do |tone|
        other = fragment(view.lc_alert("Saved", tone: tone)).at_css("[data-slot=alert]")
        assert_includes other["class"].split, "lc-alert--#{tone}"
        assert_equal (tone == :destructive ? "alert" : "status"), other["role"]
      end
      assert_raises(ArgumentError) { view.lc_alert("Saved", tone: :neutral) }
      assert_raises(ArgumentError) { view.lc_alert }
    end

    test "alerts take a title and an actions part" do
      alert = render('<%= lc_alert("Update the payment method.", title: "Payment failed") do |alert| %><%= alert.actions(class: "mt-1") do %><%= lc_button "Update" %><% end %><% end %>').at_css("[data-slot=alert]")
      body = alert.at_css("> [data-slot=alert-body]")

      assert_equal %w[alert-title alert-description alert-actions], body.element_children.map { |child| child["data-slot"] }
      assert_equal "Payment failed", body.at_css("[data-slot=alert-title]").text
      assert_equal "mt-1", body.at_css("[data-slot=alert-actions]")["class"]
      assert_equal "Update", body.at_css("[data-slot=alert-actions] button").text
    end

    test "a spinner is announced once, or hidden" do
      spinner = fragment(view.lc_spinner).at_css("[data-slot=spinner]")
      assert_equal %w[lc-spinner status], [ spinner["class"], spinner["role"] ]
      assert_equal "Loading…", spinner.at_css(".lc-sr-only").text

      quiet = fragment(view.lc_spinner(size: :sm, label: nil)).at_css("[data-slot=spinner]")
      assert_equal %w[lc-spinner lc-spinner--sm], quiet["class"].split
      assert_equal "true", quiet["aria-hidden"]
      assert_nil quiet["role"]
      assert_empty quiet.children
      assert_equal "読み込み中…", I18n.with_locale(:ja) { fragment(view.lc_spinner).text }
      assert_raises(ArgumentError) { view.lc_spinner(size: :xl) }
    end

    test "a skeleton is a hidden placeholder the caller sizes" do
      skeleton = fragment(view.lc_skeleton(class: "h-5 w-48")).at_css("span[data-slot=skeleton]")

      assert_equal %w[lc-skeleton h-5 w-48], skeleton["class"].split
      assert_equal "true", skeleton["aria-hidden"]
    end

    test "an empty state lays out an icon, a title and text before its block" do
      state = render('<%= lc_empty_state(title: "No drafts", text: "Drafts appear here.", icon: "pencil-square", level: 3, id: "empty") do %><%= lc_button "New draft" %><% end %>').at_css("#empty")

      assert_equal "lc-empty-state", state["class"]
      assert_equal %w[empty-state-icon empty-state-heading button], state.element_children.map { |child| child["data-slot"] }
      assert_equal "No drafts", state.at_css("h3[data-slot=empty-state-title]").text
      assert_equal "Drafts appear here.", state.at_css("p[data-slot=empty-state-description]").text
    end

    test "media: stands above the title in place of the icon badge" do
      state = render('<%= lc_empty_state(title: "Nothing fits", media: image_tag("/mascot.svg", alt: ""), id: "empty") %>').at_css("#empty")

      assert_equal %w[empty-state-media empty-state-heading], state.element_children.map { |child| child["data-slot"] }
      assert_equal "/mascot.svg", state.at_css("[data-slot=empty-state-media] > img")["src"]
      assert_raises(ArgumentError) { view.lc_empty_state(title: "Nothing", icon: "inbox", media: view.tag.span("x")) }
    end

    test "an empty state without a title is its block, and variant: :card puts it on a card, which class: lands on" do
      html = render('<%= lc_empty_state(variant: :card, id: "none", class: "w-full") do %><p>Nothing here</p><% end %>')
      card = html.at_css("#none[data-slot=card]")

      assert_equal "Nothing here", card.at_css("> [data-slot=empty-state] > p").text
      assert_includes card["class"].split, "w-full"
      assert_equal "lc-empty-state", card.at_css("> [data-slot=empty-state]")["class"]
      assert_equal "card: was removed in 0.24.0; use variant: :card", assert_raises(ActionView::Template::Error) { render("<%= lc_empty_state(card: true) { 'x' } %>") }.message
    end


    test "a skeleton takes a shape and a height" do
      skeleton = ->(**options) { fragment(view.lc_skeleton(**options)).at_css("span") }

      assert_equal %w[lc-skeleton lc-skeleton--circle], skeleton.(shape: :circle)["class"].split
      assert_equal "--lc-skeleton-height: calc(var(--spacing) * 14)", skeleton.(height: 14)["style"]
      assert_equal "--lc-skeleton-height: var(--spacing-control-sm)", skeleton.(height: :sm)["style"]
      assert_nil skeleton.()["style"]
      assert_raises(ArgumentError) { view.lc_skeleton(height: 0) }
      assert_raises(ArgumentError) { view.lc_skeleton(shape: :square) }
    end

    test "an empty state's padding is a class unless it is the section's" do
      state = ->(**options) { fragment(view.lc_empty_state(title: "None", **options)).at_css("[data-slot=empty-state]") }

      assert_equal %w[lc-empty-state], state.()["class"].split
      assert_equal %w[lc-empty-state lc-empty-state--padding-md], state.(padding: :md)["class"].split
      assert_equal %w[lc-empty-state lc-empty-state--padding-none], state.(padding: :none)["class"].split
    end
  end
end
