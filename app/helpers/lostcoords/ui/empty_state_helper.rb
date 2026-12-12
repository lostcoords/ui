require_relative "typography_helper"

module Lostcoords::Ui
  module EmptyState
    extend Component
  end

  module EmptyStateHelper
    # The usual empty state, a round icon badge (or media: of your own, such as an illustration), a
    # heading and a line of muted text, then the block, such as an action. Without them the block is
    # the whole content.
    def lc_empty_state(**options, &block)
      EmptyState.parse(options) => [ { title:, text:, icon:, media:, level:, padding:, variant: }, attributes ]
      raise ArgumentError, "Pass icon: or media:, not both" if icon && media
      extra = capture(&block) if block
      heading = [
        (lc_heading(title, level: level, size: :subheading, data: { slot: "empty-state-title" }) if title.present?),
        (lc_text(text, size: :small, tone: :muted, data: { slot: "empty-state-description" }) if text.present?)
      ].compact
      content = safe_join([
        (lc_icon_badge(icon: icon, shape: :round, size: :lg, data: { slot: "empty-state-icon" }) if icon),
        (tag.div(media, data: { slot: "empty-state-media" }) if media.present?),
        (tag.div(safe_join(heading), data: { slot: "empty-state-heading" }) if heading.any?),
        extra
      ].compact)
      state = { class: lc_class("lc-empty-state", (:"padding-#{padding}" unless padding == :lg)), data: { slot: "empty-state" } }
      return tag.div(content, **lc_attributes(state, attributes)) unless variant == :card

      lc_card(**attributes) { tag.div(content, **state) }
    end
  end
end
