module Lostcoords::Ui
  # Every component helper, included into Action View. support_helper loads first: the others build on it.
  module Helpers
    paths = Dir[Lostcoords::Ui::Engine.root.join("app/helpers/lostcoords/ui/*_helper.rb")].sort
    paths.partition { |path| File.basename(path) == "support_helper.rb" }.flatten.each do |path|
      require path
      include Lostcoords::Ui.const_get(File.basename(path, ".rb").camelize)
    end
  end
end
