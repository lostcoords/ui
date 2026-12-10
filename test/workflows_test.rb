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
end
