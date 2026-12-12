module Lostcoords::Ui
  module LazyFrame
    extend Component
    component classes: %w[lc-lazy-frame lc-lazy-frame--padding-md lc-lazy-frame--padding-sm], slots: %w[lazy-frame lazy-frame-error lazy-frame-fallback lazy-frame-message lazy-frame-placeholder],
      attributes: %w[data-lc-lazy-frame-retry data-lc-poll data-lc-poll-visit]
    element :"turbo-frame"
    argument :id, "The frame's id; the page at src: answers with a turbo-frame of the same id"
    argument :block, "A placeholder of your own, instead of the skeleton lines"
    option :src, "The URL it loads once it reaches the screen", required: true
    option :skeleton, "How many skeleton lines stand in for the content", [ Integer ], default: 3
    option :poll, "Reloads it this often, such as \"15s\" or 15.seconds; nil never does", default: nil
    option :link_label, "The link to src: that stands in for the frame without JavaScript", default: -> { Support.t("lostcoords.ui.lazy_frame.open") }
    option :padding, "Pads what the frame shows of its own until its content arrives (the placeholder, the message and retry a failed load shows, the link without JavaScript), not the content: sm or md, as a card pads, where the frame sits flush in a tile", %i[none sm md]
    option :error_attributes, "HTML attributes for the row a failed load shows, its message and retry, such as data:", default: {}
    aria "aria-busy", "true on the frame until its content arrives"
    aria "role=alert", "The message a failed load shows, with a button that tries again"
  end

  module LazyFrameHelper
    # A turbo-frame that loads src: once it reaches the screen. Until then it shows skeleton lines (or
    # the block) and is aria-busy; if the request fails it says so, with a button that tries again.
    # Without JavaScript it shows a link to src: instead. `import "lostcoords/ui"` handles the
    # failure, and reloads a frame with data-lc-poll.
    def lc_lazy_frame(id, **options, &block)
      LazyFrame.parse(options) => [ { src:, skeleton:, poll:, link_label:, padding:, error_attributes: }, attributes ]
      lc_label!(id, :id)
      lc_label!(src, :src)
      lc_label!(link_label, :link_label)
      raise ArgumentError, "skeleton: must be 0 or more lines" if skeleton.negative?

      placeholder = block ? capture(&block) : safe_join(Array.new(skeleton) { lc_skeleton })
      frame = { id: id, src: src, loading: "lazy", class: lc_class("lc-lazy-frame", (:"padding-#{padding}" unless padding == :none)), aria: { busy: true }, data: { slot: "lazy-frame", lc_poll: lc_poll_interval(poll) } }
      content_tag("turbo-frame", **lc_attributes(frame, attributes)) do
        tag.div(placeholder + tag.span(lc_t("lostcoords.ui.lazy_frame.loading"), class: "lc-sr-only"), data: { slot: "lazy-frame-placeholder" }) +
          tag.p(lc_link(link_label, src), data: { slot: "lazy-frame-fallback" }) +
          tag.div(**lc_attributes({}, error_attributes, { data: { slot: "lazy-frame-error" } })) do
            tag.p(role: "alert", data: { slot: "lazy-frame-message", message: lc_t("lostcoords.ui.lazy_frame.error") }) +
              lc_button(lc_t("lostcoords.ui.lazy_frame.retry"), variant: :outline, size: :sm, icon: "arrow-path", data: { lc_lazy_frame_retry: true })
          end
      end
    end

    private
      # "15s" as the attribute takes it, from a string or a duration.
      def lc_poll_interval(poll)
        return if poll.nil?
        if poll.is_a?(ActiveSupport::Duration) || poll.is_a?(Numeric)
          milliseconds = (poll.to_f * 1000).round
          return (milliseconds % 1000).zero? ? "#{milliseconds / 1000}s" : "#{milliseconds}ms"
        end
        raise ArgumentError, "Invalid poll: #{poll.inspect}. Expected a duration such as \"15s\", \"500ms\" or \"2m\"" unless poll.to_s.match?(/\A\d+(?:\.\d+)?(?:ms|s|m)\z/)

        poll.to_s
      end
  end
end
