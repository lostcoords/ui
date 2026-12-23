require "test_helper"
require "lostcoords/ui/test/layout_assertions"

class LayoutAssertionsTest < ActiveSupport::TestCase
  include Lostcoords::Ui::Test::LayoutAssertions

  class MissingHeader
    def evaluate(script, arg:)
      { "problems" => [ "Missing page header" ] }
    end
  end

  test "a missing starting anchor stops the visit before it changes the page" do
    visited = false
    error = assert_raises(Minitest::Assertion) do
      assert_lc_shared_layout(playwright: MissingHeader.new) { visited = true }
    end
    assert_includes error.message, "Missing page header"
    refute visited
  end
end
