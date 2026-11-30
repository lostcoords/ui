module Lostcoords::Ui
  module Helpers
    paths = Lostcoords::Ui.helper_load_order(Dir[Lostcoords::Ui::Engine.root.join("app/helpers/lostcoords/ui/*_helper.rb")])
    paths.each do |path|
      require path
      include Lostcoords::Ui.const_get(File.basename(path, ".rb").camelize)
    end
  end
end
