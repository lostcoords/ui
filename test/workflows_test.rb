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

  # Both registries take the job's OIDC token (trusted publishing), so the release reads no secret.
  test "release.yml publishes the gem and the npm package with no stored secret" do
    source = File.read(File.expand_path("../.github/workflows/release.yml", __dir__))
    release = YAML.load(source)
    job = release.dig("jobs", "publish")
    assert_not_includes source, "secrets."
    assert_equal "write", job.dig("permissions", "id-token")
    steps = job.fetch("steps")
    publish = steps.select { it["run"].to_s.include?("npm publish") }
    assert_equal 1, publish.size
    assert_includes publish.first["run"], "--provenance"
    assert_operator steps.index { it["run"] == "npm ci" }, :<, steps.index { it["run"].to_s.include?("bin/build npm") }
    assert_operator steps.index { it["run"].to_s.include?("bin/build npm") }, :<, steps.index { it["run"].to_s.include?("gem push") }
  end
end
