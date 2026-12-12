require "rails/generators"

module LostcoordsUi
  module Generators
    # bin/rails g lostcoords_ui:saves_once: the migration for the receipts table that
    # Lostcoords::Ui::SavesOnce keeps each write's answer in.
    class SavesOnceGenerator < Rails::Generators::Base
      desc "Add the migration for the table of receipts that saves_once keeps (lc_idempotency_receipts)"

      def create_migration
        return say_status(:skip, "a migration for lc_idempotency_receipts already exists", :yellow) if migrated?

        require "active_record"
        stamp = Time.now.utc.strftime("%Y%m%d%H%M%S")
        create_file "db/migrate/#{stamp}_create_lc_idempotency_receipts.rb", <<~RUBY
          class CreateLcIdempotencyReceipts < ActiveRecord::Migration[#{ActiveRecord::Migration.current_version}]
            def change
              create_table :lc_idempotency_receipts do |t|
                t.string :scope, null: false
                t.string :key, null: false
                t.string :fingerprint, null: false
                t.datetime :claimed_at, null: false
                t.integer :response_status
                t.string :response_location
                t.string :response_content_type
                t.text :response_body
                t.timestamps
              end
              add_index :lc_idempotency_receipts, %i[scope key], unique: true
              add_index :lc_idempotency_receipts, :created_at
            end
          end
        RUBY
      end

      private
        def migrated?
          Dir.glob(File.join(destination_root, "db/migrate/*_create_lc_idempotency_receipts.rb")).any?
        end
    end
  end
end
