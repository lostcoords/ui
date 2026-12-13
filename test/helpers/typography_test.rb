require "test_helper"

module Lostcoords::Ui
  class TypographyTest < HelperTest
    test "text can render as another element and capture markup" do
      assert fragment(view.lc_text("Owner", as: :span, size: :label)).at_css("span.lc-text--label")
      assert fragment(view.lc_text("Members", as: :h3)).at_css("h3.lc-text")
      assert_equal "now", render("<%= lc_text(as: :dd, id: \"when\") do %><time>now</time><% end %>").at_css("dd#when > time").text
    end
  end
end
