require "test_helper"

module Lostcoords::Ui
  class HostLoadersTest < ActiveSupport::TestCase
    test "helpers/hosts/controllers.js is what bin/host-loaders writes" do
      assert_equal HostLoaders.generate, HostLoaders::FILE.read, "run bin/host-loaders"
    end

    test "every controller and every feature module that doesn't import Turbo has a loader" do
      source = HostLoaders::FILE.read

      HostLoaders.controllers.each { assert_includes source, "controllers/#{it}\")" }
      HostLoaders.modules.each { assert_includes source, "\"#{it}\": " }
      assert_not_includes HostLoaders.modules, "lostcoords/ui/helpers/stream_sync"
    end
  end
end
