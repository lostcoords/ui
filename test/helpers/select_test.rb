require "test_helper"

module Lostcoords::Ui
  class SelectTest < HelperTest
    test "selects preserve their name and selected option" do
      select = fragment(view.lc_select([ [ "Private", "private" ], [ "Team", "team" ] ], name: "access", selected: "team"))
      assert_equal "access", select.at_css("select")["name"]
      assert_equal "team", select.at_css("option[selected]")["value"]
    end

    test "selects reject an unsupported size" do
      assert_raises(ArgumentError) { view.lc_select(size: :tiny) }
    end
  end
end
