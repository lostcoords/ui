require "yaml"

# What SimpleCov counts, in the test run and in the merge of its parts (bin/test).
module KitCoverage
  ROOT = File.expand_path("..", __dir__)

  # The floor test/coverage_floor.yml sets is held only when asked for: the merge holds it, a part does not.
  def self.configure(config, floor: false)
    config.root ROOT
    config.enable_coverage :branch
    # `cover` (SimpleCov 1.3's track_files) also restricts the report to this set, which the 1.2 filter alone did not: it
    # let bin/build (168 lines, `load`ed by the build tests, which the filter below meant to leave out) into the numbers.
    # The rake file is the kit's code too, and `*.rb` alone would leave it out.
    config.cover "{lib,app}/**/*.{rb,rake}"
    config.skip %r{\A/(?:.*/)?(test|bin|spec|docs|node_modules|packages)/}
    return unless floor

    held = YAML.safe_load_file(File.join(ROOT, "test/coverage_floor.yml")).fetch("ruby")
    config.minimum_coverage line: held.fetch("line"), branch: held.fetch("branch")
  end
end
