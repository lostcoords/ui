require "test_helper"
require "dummy_lock"
require "open3"
require "rails/generators"
require "rails/generators/test_case"
require "generators/lostcoords_ui/eject/eject_generator"
require "lostcoords/ui/stylesheets"

# bin/rails g lostcoords_ui:eject <component>: the copies, and the kit loading them in place of its own.
class EjectTest < Rails::Generators::TestCase
  tests LostcoordsUi::Generators::EjectGenerator
  destination Rails.root.join("tmp/generators/eject")
  setup :prepare_destination

  EJECTED = Lostcoords::Ui::Ejected
  KIT = Lostcoords::Ui::Engine.root

  test "bin/rails g lostcoords_ui:eject finds the generator" do
    assert_equal LostcoordsUi::Generators::EjectGenerator, Rails::Generators.find_by_namespace("lostcoords_ui:eject")
  end

  test "a component is its helper file, its stylesheets and its controllers" do
    plan = EJECTED.plan("lc_sheet")
    assert_equal KIT.join("app/helpers/lostcoords/ui/sheet_helper.rb").to_s, plan.helper
    assert_includes plan.components.map { it.name.demodulize }, "Sheet"
    assert_equal [ "lc_sheet_controller.js" ], plan.controllers & [ "lc_sheet_controller.js" ]
    assert_includes plan.stylesheets, "components/sheet"
    assert_equal plan, EJECTED.plan("sheet")
    assert_equal plan, EJECTED.plan("Sheet")

    # A file that holds several components is ejected whole, whichever of them is named.
    choice = EJECTED.plan("lc_radio")
    assert_equal %w[lc_checkbox lc_radio lc_switch], (choice.components.flat_map(&:helpers).map(&:to_s) & %w[lc_checkbox lc_radio lc_switch]).sort
    assert_equal choice, EJECTED.plan("lc_switch")
  end

  test "it copies the helper wrapped in Lostcoords::Ui::Ejected, the stylesheets and the controllers" do
    File.write(File.join(destination_root, "app/assets/tailwind").tap { FileUtils.mkdir_p(it) } + "/application.css", %(@import "tailwindcss";\n@import "../builds/tailwind/lostcoords_ui.css";\n))
    output = run_generator(%w[lc_sheet])

    helper = File.read(File.join(destination_root, "lib/lostcoords_ui/ejected/sheet_helper.rb"))
    assert_match(/\Amodule Lostcoords::Ui\n  module Ejected\n    module Sheet\n/, helper)
    assert_no_match(/require_relative/, helper)
    assert_nothing_raised { RubyVM::InstructionSequence.compile(helper) }
    assert_file "app/assets/tailwind/lostcoords_ui/ejected/sheet.css", KIT.join("packages/ui/css/components/sheet.css").read
    assert_file "app/javascript/controllers/lc_sheet_controller.js", KIT.join("packages/ui/js/controllers/lc_sheet_controller.js").read
    assert_file "app/assets/tailwind/application.css", %r{@import "\.\./builds/tailwind/lostcoords_ui_components\.css";}
    assert_match(/Ejected lc_sheet/, output)
  end

  test "every helper file but the support helper can be ejected, and its copy is Ruby" do
    Dir[KIT.join("app/helpers/lostcoords/ui/*_helper.rb")].reject { it.end_with?("support_helper.rb") }.each do |path|
      source = EJECTED.helper_source(File.read(path))
      assert_nothing_raised { RubyVM::InstructionSequence.compile(source) }
      assert_no_match(/require_relative/, source)
    end
  end

  test "it names what it cannot eject" do
    assert_equal "\"lc_nothing\" is no component of the kit; name one by its helper, such as lc_badge", assert_raises(ArgumentError) { EJECTED.plan("lc_nothing") }.message
    assert_match(/support_helper/, assert_raises(ArgumentError) { EJECTED.plan("lc_tw") }.message)
  end

  test "the controls entry uses ejected button styles" do
    run_generator %w[lc_button]
    entry = Lostcoords::Ui::Stylesheets.write(destination_root, :all)
    controls = entry.dirname.join("lostcoords_ui_controls.css").read
    own = File.join(destination_root, "app/assets/tailwind/lostcoords_ui/ejected/button.css")
    assert_includes controls, %(@import "#{own}";)
    assert_not_includes controls, "components/button.css"
  end

  test "the components stylesheet imports the app's copy in place of the kit's" do
    run_generator %w[lc_sheet]
    entry = Lostcoords::Ui::Stylesheets.write(destination_root, :all).read
    own = File.join(destination_root, "app/assets/tailwind/lostcoords_ui/ejected/sheet.css")

    assert_includes entry, %(@import "#{own}";)
    assert_not_includes entry, "components/sheet.css"
    assert_includes entry, "components/dialog.css"
  end

  test "the kit includes the app's helper after its own, so the copy's lc_sheet and its options win" do
    run_generator %w[lc_badge]
    copy = File.join(destination_root, "lib/lostcoords_ui/ejected/badge_helper.rb")
    File.write(copy, File.read(copy).sub('data: { slot: "badge-label" }', 'data: { slot: "own-badge" }'))
    spec = File.join(destination_root, "lib/lostcoords_ui/ejected/spec/badge.yml")
    File.write(spec, File.read(spec).sub("  - default\n", "  - default\n  - own\n"))
    lock = DummyLock.exclusive
    host = Rails.root.join("lib/lostcoords_ui/ejected")
    FileUtils.mkdir_p(host.join("spec"))
    FileUtils.cp(copy, host.join("badge_helper.rb"))
    FileUtils.cp(spec, host.join("spec/badge.yml"))
    script = <<~RUBY
      ENV["RAILS_ENV"] = "test"
      require #{Rails.root.join("config/environment").to_s.inspect}
      html = ApplicationController.render(inline: '<%= lc_badge "New", tone: :own %>')
      puts [ html.include?('data-slot="own-badge"'), Lostcoords::Ui::Component.for(:lc_badge).values(:tone).include?(:own), Lostcoords::Ui::Ejected::Badge.values(:tone).include?(:own) ].inspect
    RUBY
    out, err, status = Open3.capture3("bundle", "exec", "ruby", "-e", script, chdir: KIT.to_s)

    assert status.success?, err
    assert_equal "[true, true, true]", out.lines.last.strip
  ensure
    FileUtils.rm_rf(host) if host
    lock&.close
  end

  test "an edited copy loads again without a restart, and Component.for answers with the copy's options" do
    run_generator %w[lc_badge]
    copy = File.join(destination_root, "lib/lostcoords_ui/ejected/badge_helper.rb")
    lock = DummyLock.exclusive
    host = Rails.root.join("lib/lostcoords_ui/ejected")
    FileUtils.mkdir_p(host)
    FileUtils.cp(copy, host.join("badge_helper.rb"))
    script = <<~RUBY
      ENV["RAILS_ENV"] = "test"
      require #{Rails.root.join("config/environment").to_s.inspect}
      path = #{host.join("badge_helper.rb").to_s.inspect}
      render = -> { ApplicationController.render(inline: '<%= lc_badge "New" %>').include?('data-slot="own-badge"') }
      before = [ render.call, Lostcoords::Ui::Component.for(:lc_badge).name ]
      File.write(path, File.read(path).sub('data: { slot: "badge-label" }', 'data: { slot: "own-badge" }'))
      Lostcoords::Ui::Ejected.reload(ActionView::Base, Rails.root)
      count = Lostcoords::Ui::Component.all.count { it.helpers.include?(:lc_badge) }
      puts [ before, render.call, count ].inspect
    RUBY
    out, err, status = Open3.capture3("bundle", "exec", "ruby", "-e", script, chdir: KIT.to_s)

    assert status.success?, err
    assert_equal '[[false, "Lostcoords::Ui::Ejected::Badge"], true, 2]', out.lines.last.strip
  ensure
    FileUtils.rm_rf(host) if host
    lock&.close
  end
end
