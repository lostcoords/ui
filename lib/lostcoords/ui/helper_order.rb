module Lostcoords
  module Ui
    # Helpers whose constants later helpers interpolate load first, in this order: the field edge
    # (form) goes into the select trigger (button), and the button fills into chips (badge).
    HELPERS_FIRST = %w[support_helper.rb legacy_helper.rb tailwind_helper.rb form_helper.rb].freeze

    def self.helper_load_order(paths)
      paths.sort_by { |path| [ HELPERS_FIRST.index(File.basename(path)) || HELPERS_FIRST.size, path ] }
    end
  end
end
