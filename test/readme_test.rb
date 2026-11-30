require "test_helper"

class ReadmeTest < ActiveSupport::TestCase
  README = File.read(File.expand_path("../README.md", __dir__))

  test "the README install line names the current minor version" do
    line = README[/^gem "lostcoords-ui", "(~> [\d.]+)"$/, 1]
    assert line, "the README's Install section has a gem line with a ~> constraint"
    requirement = Gem::Requirement.new(line)
    version = Gem::Version.new(Lostcoords::Ui::VERSION)
    assert requirement.satisfied_by?(version), "#{line} does not allow #{version}"
    assert_equal version.segments.first(2), Gem::Version.new(line.delete_prefix("~> ")).segments.first(2),
      "#{line} names another minor than #{version}"
  end
end
