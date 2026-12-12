require "active_record"

module Lostcoords::Ui
  module SavesOnce
    # One row for each key a write was sent under (lc_idempotency_receipts).
    class Receipt < ActiveRecord::Base
      self.table_name = "lc_idempotency_receipts"

      Claim = Data.define(:state, :receipt)

      # Takes the key for the request: :fresh when it is new (and the request must run), :replay when
      # the same request has been answered, :processing when it is still running, :mismatch when the
      # key was used by another request.
      def self.claim(scope:, key:, fingerprint:)
        3.times do
          receipt = create_or_find_by(scope: scope, key: key) { it.fingerprint = fingerprint; it.claimed_at = Time.current }
          return Claim.new(:fresh, receipt) if receipt.previously_new_record?
          if receipt.created_at < SavesOnce::EXPIRES_IN.ago
            receipt.destroy
            next
          end
          return Claim.new(:mismatch, receipt) if receipt.fingerprint != fingerprint
          return Claim.new(:replay, receipt) if receipt.response_status
          return Claim.new(:processing, receipt) unless receipt.stale?
          # A request that never finished: one new request takes the claim over.
          return Claim.new(:fresh, receipt) if where(id: receipt.id, claimed_at: receipt.claimed_at).update_all(claimed_at: Time.current) == 1
        end
        raise ActiveRecord::RecordNotUnique, "no claim for #{key}"
      end

      # Deletes the receipts older than they are kept: a job, or a task, calls it now and then.
      def self.prune
        where(created_at: ...SavesOnce::EXPIRES_IN.ago).delete_all
      end

      def stale? = claimed_at < SavesOnce::PROCESSING_FOR.ago

      def complete(response)
        update!(response_status: response.status, response_location: response.location, response_content_type: response.media_type,
          response_body: response.body)
      end

      def release = destroy
    end
  end
end
