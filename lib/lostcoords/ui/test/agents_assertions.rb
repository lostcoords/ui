require "lostcoords/ui/agents"

module Lostcoords::Ui
  module Test
    # For an app's own test: AGENTS.md holds the block bin/rails g lostcoords_ui:agents writes, for
    # the installed version, so an agent reads this version's rules and docs.
    #
    #   class UiAgentsTest < ActiveSupport::TestCase
    #     include Lostcoords::Ui::Test::AgentsAssertions
    #     test("AGENTS.md has the kit's block for this version") { assert_lc_agents(root: Rails.root) }
    #   end
    module AgentsAssertions
      def assert_lc_agents(root:, path: "AGENTS.md")
        file = File.join(root.to_s, path)
        text = File.file?(file) ? File.read(file) : ""
        version = Agents.version(text)
        found = version ? "#{path}'s lostcoords-ui block is from #{version}, and #{VERSION} is installed" : "#{path} has no lostcoords-ui block"
        assert version == VERSION, "#{found}: run bin/rails g lostcoords_ui:agents"
        assert text == Agents.update(text), "#{path}'s lostcoords-ui block is stale: run bin/rails g lostcoords_ui:agents"
      end
    end
  end
end
