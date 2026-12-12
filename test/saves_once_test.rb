require "test_helper"
require "active_record"
require "sqlite3"
require "rails/generators"
require "rails/generators/test_case"
require "generators/lostcoords_ui/saves_once/saves_once_generator"

module Lostcoords::Ui
  # The server half of the Idempotency-Key: a write sent twice is saved once.
  class SavesOnceTest < ActionDispatch::IntegrationTest
    SAVED = []

    class ExpensesController < ActionController::Base
      include Lostcoords::Ui::SavesOnce
      saves_once only: :create

      private
        def lc_idempotency_scope = "test"

      public
      def create
        SAVED << params[:amount]
        raise "boom" if params[:amount] == "boom"
        return head(:internal_server_error) if params[:amount] == "down" && SAVED.count("down") == 1
        redirect_to "/expenses/#{SAVED.size}", status: :see_other
      end
    end

    setup do
      ActiveRecord::Base.establish_connection(adapter: "sqlite3", database: ":memory:")
      ActiveRecord::Schema.verbose = false
      ActiveRecord::Schema.define do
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
      end
      SAVED.clear
    end

    def save(amount, key: '"8e03-1"', **headers)
      with_routing do |set|
        set.draw { post "expenses" => "lostcoords/ui/saves_once_test/expenses#create" }
        post "/expenses", params: { amount: amount }, headers: { "Idempotency-Key" => key, **headers }.compact
        response
      end
    end

    test "a write without a key runs every time" do
      save("1", key: nil)
      save("1", key: nil)

      assert_equal %w[1 1], SAVED
    end

    test "the same key and request is answered with the first answer, replayed, and runs once" do
      first = save("12")
      again = save("12")

      assert_equal %w[12], SAVED
      assert_equal [ first.status, first.headers["Location"] ], [ again.status, again.headers["Location"] ]
      assert_nil first.headers["Idempotent-Replayed"]
      assert_equal "true", again.headers["Idempotent-Replayed"]
    end

    test "a bare token and a quoted string name the same key" do
      save("12", key: "abc")
      save("12", key: '"abc"')

      assert_equal %w[12], SAVED
    end

    test "the same key with another request is a 422, and runs nothing" do
      save("12")
      refused = save("13")

      assert_equal 422, refused.status
      assert_equal "key_reused", refused.headers["Lc-Failure"]
      assert_equal %w[12], SAVED
    end

    test "a key still being processed is a 409 that says so, with Retry-After, and runs nothing" do
      save("12")
      Lostcoords::Ui::SavesOnce.receipts.update_all(response_status: nil)
      busy = save("12")

      assert_equal 409, busy.status
      assert_equal "processing", busy.headers["Lc-Failure"]
      assert_equal "1", busy.headers["Retry-After"]
      assert_equal %w[12], SAVED
    end

    test "a claim whose request never finished is taken over after a minute" do
      save("12")
      Lostcoords::Ui::SavesOnce.receipts.update_all(response_status: nil, claimed_at: 2.minutes.ago)

      assert_equal 303, save("12").status
      assert_equal %w[12 12], SAVED
    end

    test "an answer of 500 or more, or an error, gives the key back, so the write may run again" do
      assert_equal 500, save("down").status
      assert_equal 303, save("down").status
      assert_equal %w[down down], SAVED

      assert_raises(RuntimeError) { save("boom", key: "other") }
      assert_equal 1, Lostcoords::Ui::SavesOnce.receipts.count
    end

    test "a receipt older than 24 hours is gone, and its key is new again" do
      save("12")
      Lostcoords::Ui::SavesOnce.receipts.update_all(created_at: 25.hours.ago)
      save("12")

      assert_equal %w[12 12], SAVED
    end

    test "prune deletes the expired receipts" do
      save("12")
      Lostcoords::Ui::SavesOnce.receipts.update_all(created_at: 25.hours.ago)

      assert_equal 1, Lostcoords::Ui::SavesOnce::Receipt.prune
    end
  end

  class SavesOnceGeneratorTest < Rails::Generators::TestCase
    tests LostcoordsUi::Generators::SavesOnceGenerator
    destination Rails.root.join("tmp/generators/saves_once")
    setup :prepare_destination

    test "it writes the receipts migration once" do
      run_generator
      run_generator

      migrations = Dir[File.join(destination_root, "db/migrate/*_create_lc_idempotency_receipts.rb")]
      assert_equal 1, migrations.size
      assert_includes File.read(migrations.first), "create_table :lc_idempotency_receipts"
    end
  end
end
