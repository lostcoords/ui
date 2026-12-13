module Lostcoords
  module Ui
    VERSION = "0.26.0.rc1"

    # A gem version as semver, for npm: "0.26.0.rc1" is "0.26.0-rc.1", "0.26.0" stays. RubyGems reads
    # the prerelease as segments (0, 26, 0, "rc", 1).
    def self.npm_version(gem_version = VERSION)
      segments = Gem::Version.new(gem_version).segments
      release, prerelease = segments.partition.with_index { |_, index| segments[0..index].all?(Integer) }
      raise ArgumentError, "#{gem_version} is not major.minor.patch with a prerelease" unless release.size == 3
      prerelease.empty? ? release.join(".") : "#{release.join(".")}-#{prerelease.join(".")}"
    end
  end
end
