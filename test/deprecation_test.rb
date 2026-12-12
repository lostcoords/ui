require "test_helper"

module Lostcoords::Ui
  class DeprecationTest < ActiveSupport::TestCase
    # The kit deprecates nothing real, so a component made up here shows the whole path.
    test "a deprecated option warns and names the release that removes it, a removed one raises, and the contract lists it" do
      sample = Module.new do
        def self.name = "Lostcoords::Ui::Sample"
        extend Component
        component helpers: :lc_sample
        element :div
        option :size, "Height", %i[md sm xs]
        deprecated :size, "use size: :sm", "0.99.0", value: :xs
        removed :tint, "use tone:", "0.20.0"
      end
      deprecator = Rails.application.deprecators[:lostcoords_ui]

      options, = assert_deprecated("lc_sample size: :xs is deprecated and will be removed in lostcoords-ui 0.99.0; use size: :sm", deprecator) { sample.parse(size: :xs) }
      assert_equal :xs, options[:size]
      assert_not_deprecated(deprecator) { sample.parse(size: :sm) }
      assert_equal "tint: was removed in 0.20.0; use tone:", assert_raises(ArgumentError) { sample.parse(tint: :red) }.message
      assert_includes Contract.to_h[:deprecations], { helpers: %w[lc_sample], option: "size", value: "xs", instead: "use size: :sm", removed_in: "0.99.0" }
      assert_not Deprecation.overdue?("0.99.0")
      assert Deprecation.overdue?(VERSION), "the version has reached it"
      assert Deprecation.overdue?("0.99.1"), "a patch release removes nothing"
    ensure
      Component.all.delete(sample)
    end

    test "no deprecation outlives the release it names" do
      overdue = Contract.to_h[:deprecations].select { |old| Deprecation.overdue?(old[:removed_in]) }

      assert_equal [], overdue, "Turn each into a removed line, or name a later breaking release (#{Deprecation.next_breaking(VERSION)} or after)"
    end
  end
end
