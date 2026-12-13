require "test_helper"
require "lostcoords/ui/test/checks_assertions"
require_relative "view_rules_test"

# The docs app is held to the checks an app is: contract, views, stylesheet, components and motion. assert_lc_agents is
# left out until the docs app has an AGENTS.md block of its own (it is not an app that installs the generator).
# What it accepts is config.lostcoords_ui.allow, each entry with its reason.
class KitChecksTest < ActiveSupport::TestCase
  include Lostcoords::Ui::Test::ChecksAssertions

  # Scoped to this test: the guides' tests run the contract check over other roots, which the entries would be stale for.
  ALLOW = {
    "contract:lc-code-block" => "the docs' own code block (DocsComponentsHelper), a kit helper until 0.18.0 and not yet back in the kit",
    "contract:--lc-code-block-padding" => "the docs' own code block's truncation height",
    "contract:--lc-code-block-lines" => "the docs' own code block's truncation height",
    "contract:lc-own-thing" => "the testing guide's example of an app's own name that shares the kit's prefix",
    "contract:lc-check" => "the guides name the lc-check binary",
    "contract:lc-toasts" => "the htmx guide names the id of the toast region",
    "motion:literal_duration:.palette-split-band[data-hovered]:not([data-fate=chosen]) .palette-split-choice:before" => "the palette split is the docs' own showpiece and runs on its own timings",
    "motion:literal_duration:.palette-split-choice:before" => "the palette split is the docs' own showpiece and runs on its own timings",
    "motion:literal_duration:.palette-split-copy" => "the palette split is the docs' own showpiece and runs on its own timings",
    "motion:literal_duration:.palette-split-label" => "the palette split is the docs' own showpiece and runs on its own timings",
    "motion:literal_duration::root::view-transition-new(root)" => "the palette split is the docs' own showpiece and runs on its own timings",
    "motion:literal_duration::root::view-transition-old(root)" => "the palette split is the docs' own showpiece and runs on its own timings",
    "motion:literal_duration:[data-state=choosing] .palette-split-band" => "the palette split is the docs' own showpiece and runs on its own timings",
    "motion:long_duration:.palette-split-band" => "the palette split's opening is a one-off showpiece the person starts, not feedback to a press",
    "motion:long_duration:.palette-split-label" => "the palette split's opening is a one-off showpiece the person starts, not feedback to a press",
    "motion:long_duration:[data-state=choosing] .palette-split-band" => "the palette split's opening is a one-off showpiece the person starts, not feedback to a press",
    "motion:long_duration:[data-state=opening] .palette-split-band" => "the palette split's opening is a one-off showpiece the person starts, not feedback to a press",
    "motion:reduced_motion:.palette-split-page" => "the page follows the scroll the person makes; it is not time-based motion"
  }.freeze

  setup do
    config = Lostcoords::Ui::Engine.config.lostcoords_ui
    @allow = config.allow
    config.allow = ALLOW
  end

  teardown { Lostcoords::Ui::Engine.config.lostcoords_ui.allow = @allow }

  test "the docs app keeps to the kit" do
    assert_lc_contract(root: Rails.root)
    warnings = assert_lc_views(root: Rails.root, own: Lostcoords::Ui::ViewRulesTest::OWN)
    assert_empty warnings.map(&:to_s)
    assert_lc_stylesheet(root: Rails.root)
    assert_lc_components(root: Rails.root)
    assert_lc_motion(root: Rails.root)
  end
end
