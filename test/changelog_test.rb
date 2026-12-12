require "test_helper"

class ChangelogTest < ActiveSupport::TestCase
  CHANGELOG = File.read(File.expand_path("../CHANGELOG.md", __dir__))

  # bin/contract-check lets a breaking release remove what the last release published, and asks the
  # CHANGELOG to say each removal; an app finds what to migrate by searching it for the name.
  test "this version's entry names each name it removes from the last release's contract" do
    version = Gem::Version.new(Lostcoords::Ui::VERSION)
    snapshots = Dir[File.expand_path("contracts/*.json", __dir__)].to_h { [ Gem::Version.new(File.basename(it, ".json")), it ] }
    previous = snapshots.keys.reject(&:prerelease?).select { it < version }.max
    now = Lostcoords::Ui::Contract.names(JSON.parse(Lostcoords::Ui::Contract.to_json))
    gone = Lostcoords::Ui::Contract.names(JSON.parse(File.read(snapshots.fetch(previous))))
      .flat_map { |kind, names| (names - now.fetch(kind)).map { "#{kind}: #{it}" } }
    return pass if gone.empty?

    entry = CHANGELOG[/^## #{Regexp.escape(version.to_s)}\n(.*?)(?=^## |\z)/m, 1]
    assert entry, "CHANGELOG.md has no ## #{version} entry to name what #{version} removes"
    unnamed = gone.reject { |line| entry.include?("`#{line.split(": ", 2).last.split(" from ").first}`") }
    assert_equal [], unnamed, "CHANGELOG.md's #{version} Upgrade checklist doesn't name these (in backticks) with their replacement"
  end
end
