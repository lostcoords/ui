module Lostcoords::Ui
  # What an app accepts, in one place for every check: config.lostcoords_ui.allow maps a key to the
  # reason it may stay. A key is the check, a colon, and the key the check prints for the finding:
  #
  #   config.lostcoords_ui.allow = {
  #     "views:app/views/x.html.erb:kit_class" => "why it may stay",       # path:rule, path:rule:token, path:line:rule
  #     "views:app/js/share.js:rebuilt:navigator.share" => "shares a PNG", # a warning is acknowledged the same way
  #     "contract:--lc-x" => "a name of the app's own that shares the prefix",
  #     "stylesheet:::selection" => "highlights inherit only in Chromium",
  #     "motion:reduced_motion:.upload-bar" => "its width is the information"
  #   }
  #
  # A Regexp key is a views key matched against the finding's text. Each check reads its own keys, and
  # fails on one no finding needs any more (stale_allow), so the list only shrinks.
  module Allow
    extend self

    CHECKS = %w[contract views stylesheet motion].freeze

    # One check's entries, without the check's prefix, as its check class takes them.
    def for(check, config: Engine.config.lostcoords_ui)
      check = check.to_s
      (config.allow || {}).each_with_object({}) do |(key, reason), entries|
        name, rest = split(key)
        entries[rest] = reason if name == check
      end
    end

    MOVE = %(put each entry in config.lostcoords_ui.allow, its check's prefix before the key ("views:", "contract:", "stylesheet:" or "motion:") and the reason it may stay as the value)

    # 0.26 removed the per-check allowlists; an app that still sets one is told where its entries go.
    def removed_setting!(config)
      %i[stylesheet_allow motion_allow].each do |name|
        raise ArgumentError, "config.lostcoords_ui.#{name} is gone in 0.26: #{MOVE}" if config.key?(name)
      end
    end

    # The same for the allow: keyword the assertions took before 0.26.
    def removed_keyword!(allow)
      raise ArgumentError, "assert_lc_*(allow:) is gone in 0.26: #{MOVE}" unless allow.nil?
    end

    # Fails at once on an entry no check reads, or without a reason, so a typo isn't a silent no-op.
    def validate!(allow)
      (allow || {}).each do |key, reason|
        split(key)
        raise ArgumentError, "config.lostcoords_ui.allow: give #{key.inspect} the reason it may stay" unless reason.is_a?(String) && !reason.strip.empty?
      end
    end

    # [check, key] for an entry; a Regexp is a views entry.
    def split(key)
      return [ "views", key ] if key.is_a?(Regexp)

      check, _, rest = key.to_s.partition(":")
      return [ check, rest ] if CHECKS.include?(check) && !rest.empty?

      raise ArgumentError, "config.lostcoords_ui.allow: #{key.inspect} starts with none of #{CHECKS.map { |name| "#{name}:" }.join(" ")} (the check, then the key it prints), as in \"views:app/views/x.html.erb:kit_class\""
    end
  end
end
