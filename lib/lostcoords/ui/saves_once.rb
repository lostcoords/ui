require "digest"
require "json"
require "active_support/core_ext/numeric/time"

module Lostcoords::Ui
  # The server half of the Idempotency-Key the kit sends with every form write: a write that is sent
  # twice (Retry after a lost answer, Save pressed again) is saved once, and the second request is
  # answered with what the first got.
  #
  #   class ExpensesController < ApplicationController
  #     include Lostcoords::Ui::SavesOnce
  #     saves_once only: :create
  #   end
  #
  # bin/rails g lostcoords_ui:saves_once adds the receipts table, and bin/rails db:migrate makes it.
  #
  # A receipt is kept for the key under its scope (the signed-in person, or the session: override
  # lc_idempotency_scope) with a fingerprint of the request, and holds the status, Location, content
  # type and body of the answer. Then:
  #
  # - the first request claims the key, runs, and keeps its answer (an answer of 500 or more, or an
  #   error, gives the claim back: the write may run again);
  # - the same key and the same request again is answered with the kept answer and
  #   `Idempotent-Replayed: true`, without running;
  # - the same key while the first request is still running gets a 409 with `Retry-After: 1` and
  #   `Lc-Failure: processing`, which the kit sends once more by itself;
  # - the same key with another request (a different fingerprint) gets a 422;
  # - a receipt expires after 24 hours (Stripe's floor), and a claim whose request never finished
  #   after a minute.
  #
  # The key is the Structured Field string the draft names (`Idempotency-Key: "8e03…"`); a bare
  # token is read too. A flash set by the first request isn't replayed. lc_idempotency_fingerprint
  # decides what makes two requests the same: the method, the path and the parameters without the
  # CSRF token, a file by its name and size.
  module SavesOnce
    extend ActiveSupport::Concern

    HEADER = "Idempotency-Key".freeze
    REPLAYED = "Idempotent-Replayed".freeze
    EXPIRES_IN = 24.hours
    PROCESSING_FOR = 1.minute
    MAX_KEY = 255

    # The receipts' model, loaded on first use so an app without ActiveRecord can skip it.
    def self.receipts
      require "lostcoords/ui/saves_once/receipt"
      Receipt
    end

    class_methods do
      # An around_action for the writes that keep a receipt: `saves_once only: :create`.
      def saves_once(**options)
        around_action :lc_saves_once, **options
      end
    end

    private
      def lc_saves_once(&write)
        key = lc_idempotency_key
        return yield if key.nil? || request.get? || request.head?

        claim = SavesOnce.receipts.claim(scope: lc_idempotency_scope, key: key, fingerprint: lc_idempotency_fingerprint)
        case claim.state
        when :fresh then lc_keep_answer(claim.receipt, &write)
        when :replay then lc_replay(claim.receipt)
        when :processing then lc_refuse_key(:conflict, "processing", retry_after: 1)
        else lc_refuse_key(:unprocessable_entity, "key_reused")
        end
      end

      def lc_keep_answer(receipt)
        yield
        if response.status >= 500 then receipt.release else receipt.complete(response) end
      rescue Exception # rubocop:disable Lint/RescueException
        receipt.release
        raise
      end

      def lc_replay(receipt)
        response.set_header(REPLAYED, "true")
        render body: receipt.response_body, status: receipt.response_status, location: receipt.response_location,
          content_type: receipt.response_content_type
      end

      def lc_refuse_key(status, failure, retry_after: nil)
        response.set_header("Retry-After", retry_after.to_s) if retry_after
        response.set_header("Lc-Failure", failure)
        head status
      end

      # The key the request carries, as a string, or nil: a quoted Structured Field string, or a bare
      # token, up to 255 characters.
      def lc_idempotency_key
        value = request.headers[HEADER].to_s.strip
        value = value[1..-2].gsub(/\\(["\\])/, '\1') if value.start_with?('"') && value.end_with?('"') && value.length >= 2
        value.presence if value.length <= MAX_KEY
      end

      # Whose keys these are: two people can send the same one. Override it to the signed-in person.
      def lc_idempotency_scope
        [ controller_path, try(:current_user)&.id || session.id.to_s ].join(":")
      end

      # What a key sent again must carry to be the same request.
      def lc_idempotency_fingerprint
        fields = lc_fingerprint_fields(request.request_parameters.except(request_forgery_protection_token.to_s))
        Digest::SHA256.hexdigest(JSON.generate([ request.request_method, request.path, request.query_parameters, fields ]))
      end

      def lc_fingerprint_fields(value)
        case value
        when Hash then value.transform_values { lc_fingerprint_fields(it) }
        when Array then value.map { lc_fingerprint_fields(it) }
        when ActionDispatch::Http::UploadedFile then [ value.original_filename, value.size ]
        else value
        end
      end
  end
end
