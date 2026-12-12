module Lostcoords::Ui
  module Skeleton
    extend Component
  end

  module SkeletonHelper
    # A placeholder, a line of text tall and full width unless shape: and height: say otherwise; size
    # its width with class:. It is hidden from assistive technology, so mark the region that is
    # loading with aria-busy.
    def lc_skeleton(**options)
      Skeleton.parse(options) => [ { shape:, height: }, attributes ]
      raise ArgumentError, "height: #{height.inspect} isn't a positive number of steps; use a number above 0, :sm, :md or :lg" if height.is_a?(Numeric) && !height.positive?

      size = height.is_a?(Numeric) ? "calc(var(--spacing) * #{height})" : ("var(--spacing-control-#{height})" if height)
      defaults = { class: lc_class("lc-skeleton", (shape unless shape == :line)), style: ("--lc-skeleton-height: #{size}" if size), aria: { hidden: true }, data: { slot: "skeleton" } }
      tag.span(**lc_attributes(defaults, attributes))
    end
  end
end
