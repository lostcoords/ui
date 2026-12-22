require "rails/generators"

module LostcoordsUi
  module Generators
    class GalleryGenerator < Rails::Generators::Base
      source_root File.expand_path("templates", __dir__)
      desc "Add an editable UI gallery at /__development__/ui in development"

      def install_gallery
        create_file "app/controllers/ui_gallery_controller.rb", <<~RUBY, skip: true
          class UiGalleryController < ApplicationController
            def show
              head :not_found unless Rails.env.development?
            end
          end
        RUBY
        copy_file "show.html.erb", "app/views/ui_gallery/show.html.erb", skip: true
        route 'get "/__development__/ui", to: "ui_gallery#show" if Rails.env.development?'
      end
    end
  end
end
