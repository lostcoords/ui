require "test_helper"
require "open3"

module Lostcoords::Ui
  class ViewFixTest < ActiveSupport::TestCase
    test "the old spacing fixer tells the app to remove the task" do
      output, status = Open3.capture2e("bin/rails", "lostcoords_ui:fix[spacing_step]", chdir: Engine.root)

      assert_not status.success?
      assert_includes output, "lostcoords_ui:fix was removed in 0.30.0"
      assert_includes output, "remove this task"
    end
  end
end
