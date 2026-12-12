module Lostcoords::Ui
  module Skeleton
    extend Component
    component classes: %w[lc-skeleton lc-skeleton--circle lc-skeleton--round], slots: %w[skeleton], variables: %w[--lc-skeleton-height --lc-skeleton-radius]
    element :span
    option :shape, "line is a rounded bar, round a pill, circle a pill as wide as it is tall (an avatar); line and round are full width unless class: sizes them", %i[line round circle]
    option :height, "How tall it is: a line of text by default; a number of --spacing steps (14 is 3.5rem), or sm, md or lg for the height of a control of that size, to stand where one will be", [ Numeric, :sm, :md, :lg ], default: nil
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
