require "test_helper"
require "lostcoords/ui/test/checks_assertions"

# The docs app is held to the checks an app is: contract, views, stylesheet, components and motion. assert_lc_agents is
# left out until the docs app has an AGENTS.md block of its own (it is not an app that installs the generator).
# What it accepts is config.lostcoords_ui.allow, each entry with its reason.
class KitChecksTest < ActiveSupport::TestCase
  include Lostcoords::Ui::Test::ChecksAssertions

  # The docs' own names that share the kit's prefix, and the testing guide's example of an app's own
  # (ContractTest::DOCS_OWN), and the id of the toast region the htmx guide names.
  OWN = %w[lc-own-thing].freeze

  # Scoped to this test: the guides' tests run the contract check over other roots, which the entries would be stale for.
  ALLOW = {
    "contract:lc-own-thing" => "the testing guide's example of an app's own name that shares the kit's prefix",
    'views:app/assets/tailwind/host-panel.css:restyle:html:not([data-host="typescript"]) [data-host-source="rails"]:not([data-truncated]) ~ [data-slot="code-block-expand"]' => "the docs keep both hosts' sources available to Markdown export and hide the control when the reader's host has no clipped lines",
    "views:app/models/docs_events.rb:page_event" => "the Events guide names Turbo's events to say which one sends each lc:leave and lc:arrive: it documents them and listens to none",
    "views:app/views/fixtures/*:hand_rolled_stack" => "the browser specs' fixture pages: each wrapper carries the data attributes and page padding a spec drives",
    "views:app/views/fixtures/sheets.html.erb:hand_built_widget:popover" => "the manual popover mounts the snap sheet alone in the top layer so no second panel positions it or manages focus during keyboard tests",
    "views:app/views/fixtures/*:spacing_step" => "the browser specs' fixture pages place their wrappers with the numbers the specs measure",
    "views:app/views/stress/*:spacing_step" => "the stress page's wrapper is scaffolding for the rows it measures",
    "views:app/views/home/example_project*.html.erb:hand_rolled_stack" => "the example pages the guides screenshot: a main and a form that carry their own layout",
    "views:app/views/examples/*:hand_rolled_stack" => "an example page whose list is its own markup",
    "views:app/views/stress/*:hand_rolled_stack" => "the stress page's wrapper is scaffolding for the rows it measures",
    "views:app/views/showcase/*:hand_rolled_stack" => "the docs' own page layout around the components, written with the classes a reader copies",
    "views:app/views/showcase/specimens/*:hand_rolled_stack" => "a specimen's wrapper is scaffolding that places the component it shows; the stack is not what it teaches",
    "views:app/views/showcase/_palette_split.html.erb:hand_built_widget:dialog" => "the palette split is a full-page showpiece with its own open and close, not a dialog the kit renders",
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
    warnings = assert_lc_views(root: Rails.root, own: OWN)
    assert_empty warnings.map(&:to_s)
    assert_lc_stylesheet(root: Rails.root)
    assert_lc_components(root: Rails.root)
    assert_lc_motion(root: Rails.root)
  end
end
