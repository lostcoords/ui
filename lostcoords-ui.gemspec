require_relative "lib/lostcoords/ui/version"

Gem::Specification.new do |spec|
  spec.name = "lostcoords-ui"
  spec.version = Lostcoords::Ui::VERSION
  spec.authors = [ "Lost Coordinates" ]
  spec.summary = "A component kit for Rails with Turbo and for TypeScript with htmx: lc_* helpers, one Tailwind CSS stylesheet and Stimulus."
  spec.homepage = "https://github.com/lostcoords/ui"
  spec.metadata = {
    "source_code_uri" => "https://github.com/lostcoords/ui",
    "documentation_uri" => "https://ui.lostcoords.com",
    "bug_tracker_uri" => "https://github.com/lostcoords/ui/issues",
    "changelog_uri" => "https://github.com/lostcoords/ui/releases",
    "allowed_push_host" => "https://rubygems.org"
  }
  spec.required_ruby_version = ">= 4.0"
  spec.license = "MIT"
  spec.files = Dir.chdir(__dir__) do
    Dir[
      "app/**/*",
      "config/**/*",
      "doc/**/*.md",
      "lib/**/*",
      "packages/ui/{css,js,icons}/**/*",
      "packages/ui/rules.json",
      "spec/attributes.yml",
      "spec/components/*.yml",
      "spec/view_check.yml",
      "CHANGELOG.md",
      "UPGRADING.md",
      "LICENSE",
      "README.md"
    ]
  end
  spec.require_paths = [ "lib" ]

  spec.add_dependency "actionview", ">= 8.1"
  spec.add_dependency "railties", ">= 8.1"
  spec.add_dependency "nokogiri", ">= 1.16"
  spec.add_dependency "tailwind_merge", "~> 1.5"
  spec.add_dependency "unicode-emoji", "~> 4.2"
end
