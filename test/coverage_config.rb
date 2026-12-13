require "yaml"

# What SimpleCov counts, in the test run and in the merge of its parts (bin/test).
module KitCoverage
  ROOT = File.expand_path("..", __dir__)

  # The floor test/coverage_floor.yml sets is held only when asked for: the merge holds it, a part does not.
  def self.configure(config, floor: false)
    config.root ROOT
    config.enable_coverage :branch
    config.track_files "{lib,app}/**/*.rb"
    config.add_filter %r{\A/(?:.*/)?(test|bin|spec|docs|node_modules|packages)/}
    return unless floor

    held = YAML.safe_load_file(File.join(ROOT, "test/coverage_floor.yml")).fetch("ruby")
    config.minimum_coverage line: held.fetch("line"), branch: held.fetch("branch")
  end
end
