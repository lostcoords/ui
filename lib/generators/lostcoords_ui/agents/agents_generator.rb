require "rails/generators"
require "lostcoords/ui/agents"

module LostcoordsUi
  module Generators
    # bin/rails g lostcoords_ui:agents: writes the kit's block into AGENTS.md, or replaces the one
    # there, and leaves the rest of the file as it is. Run it again after each upgrade;
    # assert_lc_agents fails until you do.
    class AgentsGenerator < Rails::Generators::Base
      desc "Write or update the lostcoords-ui block in AGENTS.md: the kit's rules, checks and docs index for the installed version"

      def update_agents_md
        path = File.join(destination_root, "AGENTS.md")
        create_file "AGENTS.md", Lostcoords::Ui::Agents.update(File.file?(path) ? File.read(path) : ""), force: true
      end
    end
  end
end
