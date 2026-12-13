module Lostcoords::Ui
  module Carousel
    extend Component
  end

  module CarouselHelper
    # Slides in a row that scrolls and snaps to each one, so a swipe or a trackpad is the browser's
    # own. It yields a builder; each `carousel.slide do … end` adds one, which reads "1 of 5".
    # Previous and next, a dot per slide (dots: false leaves them out) and the arrow keys move by a
    # slide, in the reading direction; counter: true shows "2 / 5". The current slide comes from an
    # IntersectionObserver, and each change dispatches lc-carousel:change with { index }. It opens at
    # start:, and any element with data-lc-carousel-show="<the carousel's id>" and
    # data-lc-carousel-index="<a slide, from 0>" shows that slide when pressed, even in a dialog the
    # same press opens. It never moves on its own. Without JavaScript the row still scrolls and
    # snaps, and the buttons stay hidden.
    def lc_carousel(**options, &block)
      Carousel.parse(options) => [ { label:, start:, dots:, counter:, previous_label:, next_label:, position_label:, viewport_attributes: }, attributes ]
      { label: label, previous_label: previous_label, next_label: next_label, position_label: position_label }.each { |name, value| lc_label!(value, name) }
      raise ArgumentError, "position_label: needs %{index} and %{count}, as in \"%{index} of %{count}\"" unless %w[%{index} %{count}].all? { |name| position_label.include?(name) }
      parts = Parts::Carousel.new(self)
      capture(parts, &block) if block
      raise ArgumentError, "lc_carousel needs at least one slide" if parts.slides.empty?

      count = parts.slides.size
      raise ArgumentError, "start: must be a slide, from 0 to #{count - 1}" unless (0...count).cover?(start)

      slides = parts.slides.each_with_index.map do |(content, slide_attributes), index|
        defaults = { role: "group", aria: { roledescription: lc_t("lostcoords.ui.carousel.slide"), label: position_label.sub("%{index}", (index + 1).to_s).sub("%{count}", count.to_s) },
          data: { slot: "carousel-slide" } }
        tag.div(content, **lc_attributes(defaults, slide_attributes))
      end
      viewport = tag.div(safe_join(slides), **lc_attributes({ tabindex: 0, data: { slot: "carousel-viewport" } }, viewport_attributes))
      root = { class: "lc-carousel", aria: { roledescription: lc_t("lostcoords.ui.carousel.carousel"), label: label },
        data: { slot: "carousel", controller: "lc-carousel", lc_carousel_start: (start if start.positive?),
          lc_carousel_counter: (lc_t("lostcoords.ui.carousel.counter", index: "%{index}", count: count) if counter) } }
      tag.section(**lc_attributes(root, attributes)) do
        safe_join([ viewport, (lc_carousel_controls(count, start, dots, counter, previous_label, next_label) if count > 1) ].compact)
      end
    end

    private
      def lc_carousel_controls(count, start, dots, counter, previous_label, next_label)
        step = ->(direction, icon, disabled) do
          lc_icon_button((direction == :previous ? previous_label : next_label), icon: icon, variant: :secondary, shape: :round, aria: { disabled: (true if disabled) },
            data: { slot: "carousel-#{direction}" })
        end
        dot_row = if dots
          tag.div(data: { slot: "carousel-dots" }) do
            safe_join((0...count).map do |index|
              tag.button(type: "button", aria: { label: lc_t("lostcoords.ui.carousel.go_to", index: index + 1), current: (true if index == start) },
                data: { slot: "carousel-dot" })
            end)
          end
        end
        # The slides' own names and the status say where the reader is; the counter is for the eye.
        shown = tag.span(lc_t("lostcoords.ui.carousel.counter", index: start + 1, count: count), aria: { hidden: true }, data: { slot: "carousel-counter" }) if counter
        status = tag.p(class: "lc-sr-only", role: "status", data: { slot: "carousel-status" })
        tag.div(data: { slot: "carousel-controls" }) do
          safe_join([ step.call(:previous, "chevron-left", start.zero?), dot_row, shown, step.call(:next, "chevron-right", start == count - 1), status ].compact)
        end
      end
  end
end
