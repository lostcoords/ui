require "active_support/deprecation"

module Lostcoords::Ui
  # What the kit warns of before it removes it. The engine registers the deprecator as
  # Rails.application.deprecators[:lostcoords_ui], so a host's config.active_support.deprecation
  # (:raise in tests, :log in production) applies to it as to Rails' own.
  #
  # A component deprecates an option, or one of its values, beside the ones it has removed:
  #
  #   deprecated :size, "use size: :sm", "0.24.0", value: :xs   # warns, and still works
  #   removed :size, "use size: :sm", "0.24.0", value: :xs      # raises, from 0.24.0
  #
  # Contract.to_h lists each deprecation, and a test fails once the version reaches the release
  # that removes it, so the line turns into a removed line then.
  module Deprecation
    extend self

    # The version numbers that change only in a breaking release: the minor while the major is 0, as
    # a host's `~> 0.21.1` reads it, and the major from 1.0.
    def breaking(version)
      major, minor = Gem::Version.new(version).segments
      major.zero? ? [ 0, minor.to_i ] : [ major ]
    end

    # The first release that may remove a name: 0.22.0 after 0.21.1, 2.0.0 after 1.4.0.
    def next_breaking(version)
      major, minor = breaking(version)
      minor ? "0.#{minor + 1}.0" : "#{major + 1}.0.0"
    end

    # Whether a deprecation's removed_in can no longer hold: version has reached it, or it names no
    # breaking release (0.22.3 can't remove anything).
    def overdue?(removed_in, version = VERSION)
      segments = Gem::Version.new(removed_in).segments
      Gem::Version.new(removed_in) <= Gem::Version.new(version) || segments.drop(breaking(removed_in).size).any?(&:positive?)
    end

    def deprecator = @deprecator ||= ActiveSupport::Deprecation.new(next_breaking(VERSION), "lostcoords-ui")
  end

  # "lc_button size: :xs is deprecated and will be removed in lostcoords-ui 0.24.0; use size: :sm"
  def self.deprecate(what, removed_in, instead)
    Deprecation.deprecator.warn("#{what} is deprecated and will be removed in lostcoords-ui #{removed_in}; #{instead}")
  end

  # Whether a check that costs a lookup per render is skipped: in production.
  def self.quiet? = !defined?(Rails) || Rails.env.production?

  # Logs a mistake the kit can see at render time and cannot raise for, once per message. Nothing
  # in production.
  def self.misuse(message)
    return if quiet?

    @misused ||= Set.new
    Rails.logger.warn("lostcoords-ui: #{message}") if @misused.add?(message)
  end
end
