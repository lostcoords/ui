require "test_helper"

module Lostcoords::Ui
  class FeedbackTest < HelperTest
    test "an empty state lays out an icon, a title and text before its block" do
      state = fragment(view.lc_empty_state(title: "No drafts", text: "Start one.", icon: "inbox", level: 3) { view.lc_button("New draft") }).at_css("[data-slot=empty-state]")
      assert_equal %w[span div button], state.element_children.map(&:name)
      assert state.at_css("[data-slot=empty-state-icon] svg")
      assert_equal "No drafts", state.at_css("h3[data-slot=empty-state-title]").text
      assert_equal "Start one.", state.at_css("p[data-slot=empty-state-description]").text

      title_only = fragment(view.lc_empty_state(title: "Nothing here")).at_css("[data-slot=empty-state]")
      assert_equal "Nothing here", title_only.at_css("h2").text
      assert_nil title_only.at_css("[data-slot=empty-state-icon]")

      card = fragment(view.lc_empty_state(title: "Empty", card: true, id: "empty")).at_css("[data-slot=card]")
      assert card.at_css("> #empty[data-slot=empty-state]")
    end

    test "loading feedback is announced once or explicitly decorative" do
      spinner = fragment(view.lc_spinner(label: "Saving")).at_css("span")
      assert_equal "status", spinner["role"]
      assert_equal "Saving", spinner.at_css(".sr-only").text
      assert_nil spinner["aria-hidden"]

      decorative = fragment(view.lc_spinner(label: nil)).at_css("span")
      assert_nil decorative["role"]
      assert_equal "true", decorative["aria-hidden"]
      assert_equal "", decorative.text

      skeleton = fragment(view.lc_skeleton(class: "h-8 w-40")).at_css("span")
      assert_equal "true", skeleton["aria-hidden"]
      assert_includes skeleton["class"].split, "h-8"
      assert_not_includes skeleton["class"].split, "h-4"
    end

    test "form alerts escape messages and preserve tone and caller data" do
      alert = fragment(view.lc_alert("<Error>", data: { controller: "dismiss" }, aria: { describedby: "hint" })).at_css("div")
      assert_equal "alert", alert["role"]
      assert_equal "destructive", alert["data-tone"]
      assert_equal "dismiss", alert["data-controller"]
      assert_equal "hint", alert["aria-describedby"]
      assert_equal "<Error>", alert.at_css("p").text
      assert_nil alert.at_css("error")
      assert_equal "true", alert.at_css("svg")["aria-hidden"]
      assert_equal "status", fragment(view.lc_alert("Saved", tone: :success)).at_css("div")["role"]
    end

    test "alerts take a title and an actions part" do
      html = render('<%= lc_alert "Declined.", title: "Payment failed", tone: :warning do |alert| %><%= alert.actions do %>Retry<% end %><% end %>')
      alert = html.at_css("[data-slot=alert]")
      assert_equal "status", alert["role"]
      assert_equal "Payment failed", alert.at_css("[data-slot=alert-title]").text
      assert_equal "Declined.", alert.at_css("[data-slot=alert-description]").text
      assert_equal "Retry", alert.at_css("[data-slot=alert-actions]").text
      assert_raises(ArgumentError) { view.lc_alert(nil) }
    end

    test "an empty state captures content with merged attributes" do
      html = view.lc_empty_state(id: "content", class: "p-8", data: { controller: "example" }) { view.tag.h2("Title") }
      surface = fragment(html).at_css("div#content")
      assert_equal "Title", surface.at_css("h2").text
      assert_includes surface["class"].split, "p-8"
      assert_equal "example", surface["data-controller"]
    end

    test "spinners reject an unknown size and alerts an unknown tone" do
      assert_raises(ArgumentError) { view.lc_spinner(size: :missing) }
      assert_raises(ArgumentError) { view.lc_alert("Oops", tone: :missing) }
    end

    test "alerts take every feedback tone" do
      BadgeHelper::BADGE_TONES.each_key do |tone|
        assert view.lc_alert("Feedback", tone: tone).present?
      end
    end
  end
end
