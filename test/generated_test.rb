require "test_helper"

# What bin/spec writes: the TypeScript core's modules, the host loaders and the Markdown in doc/.
class GeneratedTest < ActionDispatch::IntegrationTest
  test "every generated file is what bin/spec writes" do
    stale = Generated.stale

    assert_empty stale, "run bin/spec: #{stale.join(', ')}"
  end

  test "every controller and every feature module that doesn't import Turbo has a loader" do
    source = Lostcoords::Ui::HostLoaders::FILE.read

    Lostcoords::Ui::HostLoaders.controllers.each { assert_includes source, "controllers/#{it}\")" }
    Lostcoords::Ui::HostLoaders.modules.each { assert_includes source, "\"#{it}\": " }
    assert_not_includes Lostcoords::Ui::HostLoaders.modules, "lostcoords/ui/helpers/stream_sync"
  end
end
