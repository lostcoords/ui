require "test_helper"

class ReadmeTest < ActiveSupport::TestCase
  README = File.read(File.expand_path("../README.md", __dir__))

  test "the README's JavaScript API lists each module and name the contract does" do
    section = README[/^## JavaScript API\n(.*?)^## /m, 1]
    assert section, "the README has a JavaScript API section"
    rows = section.scan(/^\| `([^`]+)` \| (.*) \|$/).to_h
    assert_equal Lostcoords::Ui::Contract.javascript.keys.sort, rows.keys.sort
    Lostcoords::Ui::Contract.javascript.each do |path, names|
      assert_equal [], names.reject { |name| rows[path].include?("`#{name}") }, "#{path}'s row names each export"
    end
  end

  test "the README's component table lists every helper under the page that documents it" do
    section = README[/^## Components\n(.*?)^## /m, 1]
    assert section, "the README has a Components section"
    listed = section.scan(%r{\[[^\]]+\]\(https://ui\.lostcoords\.com/components/(\w+)\): ((?:`lc_\w+`(?:, )?)+)})
      .to_h { |id, helpers| [ id.to_sym, helpers.scan(/lc_\w+/).map(&:to_sym) ] }
    assert_equal Showcase.sections.to_h { [ it.id, it.components ] }, listed
  end

  test "the README install line names the current minor version" do
    line = README[/^gem "lostcoords-ui", "(~> [\d.]+)"$/, 1]
    assert line, "the README's Install section has a gem line with a ~> constraint"
    requirement = Gem::Requirement.new(line)
    version = Gem::Version.new(Lostcoords::Ui::VERSION)
    # A release candidate isn't what an app installs: its README keeps the last final release's line.
    return pass if version.prerelease?
    assert requirement.satisfied_by?(version), "#{line} does not allow #{version}"
    assert_equal version.segments.first(2), Gem::Version.new(line.delete_prefix("~> ")).segments.first(2),
      "#{line} names another minor than #{version}"
  end
end
