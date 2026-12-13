require "test_helper"
require "open3"
require "yaml"

# Every step a GitHub workflow runs is a command bash can parse. YAML ends a plain value at " #", so
# `abort "No #{file}"` on one line became an unclosed quote, and the release stopped at publish.
class WorkflowsTest < ActiveSupport::TestCase
  Dir[File.expand_path("../.github/workflows/*.yml", __dir__)].each do |path|
    test "#{File.basename(path)}: every run step is a command bash can parse" do
      steps = YAML.load_file(path).fetch("jobs").flat_map { |name, job| (job["steps"] || []).map { [ name, it ] } }
      steps.select { |_, step| step["run"] }.each do |job, step|
        _, error, status = Open3.capture3("bash", "-n", stdin_data: step["run"])
        assert status.success?, "#{File.basename(path)} #{job} \"#{step["name"] || step["run"][0, 40]}\": #{error}"
      end
    end
  end

  # GitHub rejects the `secrets` context in a step's `if`, so the release maps NPM_TOKEN into the
  # job's env and the npm steps test that: with no token they are skipped, and a tag still
  # releases the gem.
  test "release.yml publishes to npm only when NPM_TOKEN is set, and never reads secrets in an if" do
    release = YAML.load_file(File.expand_path("../.github/workflows/release.yml", __dir__))
    job = release.dig("jobs", "publish")
    assert_equal "${{ secrets.NPM_TOKEN }}", job.dig("env", "NPM_TOKEN")
    steps = job.fetch("steps")
    assert_empty steps.select { it["if"].to_s.include?("secrets.") }
    publish = steps.select { it["run"].to_s.include?("npm publish") }
    assert_equal 1, publish.size
    assert_equal "env.NPM_TOKEN != ''", publish.first["if"]
    assert_operator steps.index { it["run"] == "npm ci" }, :<, steps.index { it["run"].to_s.include?("bin/build npm") }
    assert_operator steps.index { it["run"].to_s.include?("bin/build npm") }, :<, steps.index { it["run"].to_s.include?("gem push") }
  end
end
