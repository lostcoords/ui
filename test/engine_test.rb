require "test_helper"

module Lostcoords::Ui
  class EngineTest < ActiveSupport::TestCase
    Asset = Data.define(:path)

    # A load path that finds each logical path in the files it is given, else in the kit's own.
    def load_path(found = {})
      scripts = Engine.root.join("packages/ui/js")
      Struct.new(:found) do
        define_method(:find) { |logical| Asset.new(Pathname(found.fetch(logical) { scripts.join(logical).to_s })) }
      end.new(found)
    end

    test "the docs app's scripts leave every kit module its own" do
      assert_equal [], Engine.shadowed_scripts(Rails.application.assets.load_path)
    end

    test "a host script at a kit helper's path is named with the module it hides" do
      shadowed = Engine.shadowed_scripts(load_path("helpers/drag.js" => "/app/javascript/helpers/drag.js"))

      assert_equal [ [ "/app/javascript/helpers/drag.js", "helpers/drag.js" ] ], shadowed
    end

    test "the kit lists its controllers by identifier and asset path" do
      controllers = Lostcoords::Ui.controllers

      assert_equal "controllers/lc_carousel_controller.js", controllers["lc-carousel"]
      assert controllers.values.all? { Rails.application.assets.load_path.find(it) }, "each path resolves in the asset pipeline"
    end

    test "a host controller of a kit controller's name replaces it on purpose" do
      host = { "controllers/lc_sheet_controller.js" => "/app/javascript/controllers/lc_sheet_controller.js" }

      assert_equal [], Engine.shadowed_scripts(load_path(host))
    end
  end
end
