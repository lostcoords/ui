module Lostcoords::Ui
  module Carousel
    extend Component
    component classes: %w[lc-carousel], slots: %w[carousel carousel-controls carousel-counter carousel-dot carousel-dots carousel-next carousel-previous carousel-slide carousel-status carousel-viewport],
      variables: %w[--lc-carousel-gap --lc-carousel-slide-size], attributes: %w[data-lc-carousel-index data-lc-carousel-show], controllers: %w[lc-carousel]
    event "lc-carousel:change", "Another slide is shown", detail: { index: "The slide's position, from 0" }
    element :section
    option :label, "Names the carousel, such as \"Photos of Sagyo Cafe\"", required: true
    option :start, "The slide it opens at, counting from 0", [ Integer ], default: 0
    option :dots, "A dot per slide between previous and next", [ true, false ]
    option :previous_label, "Names the previous button", default: -> { Support.t("lostcoords.ui.carousel.previous") }
    option :next_label, "Names the next button", default: -> { Support.t("lostcoords.ui.carousel.next") }
    option :position_label, "Names each slide by its place, and is what the status reads out; %{index} and %{count} stand for the slide and the number of slides", default: -> { Support.t("lostcoords.ui.carousel.position", index: "%{index}", count: "%{count}") }
    flag :counter, "Shows where the reader is, such as 2 / 5, between previous and next"
    option :viewport_attributes, "Attributes for the row that scrolls", default: {}
    pattern "carousel"
    key %w[ArrowLeft ArrowRight], "Anywhere in the carousel but a field, moves to the previous or next slide in the reading direction; in a dialog, anywhere in the dialog but a field"
    aria "aria-roledescription", "carousel on the carousel, named by label:, and slide on each slide"
    aria "role=group", "Each slide, named by its place, such as 2 of 5"
    aria "aria-current", "true on the dot of the slide shown"
    aria "aria-disabled", "On Previous at the first slide and Next at the last"
    aria "inert", "On each slide wholly out of view, so Tab and a screen reader reach only the slides a reader sees"
    aria "role=status", "Reads out the slide a button or an arrow key moved to, and the slide shown as the dialog around the carousel opens; a swipe isn't read out"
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
          data: { slot: "carousel-slide", lc_carousel_target: "slide" } }
        tag.div(content, **lc_attributes(defaults, slide_attributes))
      end
      viewport = tag.div(safe_join(slides), **lc_attributes({ tabindex: 0, data: { slot: "carousel-viewport" } }, viewport_attributes, { data: { lc_carousel_target: "viewport" } }))
      root = { class: "lc-carousel", aria: { roledescription: lc_t("lostcoords.ui.carousel.carousel"), label: label },
        data: { slot: "carousel", controller: "lc-carousel", action: "keydown->lc-carousel#key", lc_carousel_start_value: (start if start.positive?),
          lc_carousel_counter_value: (lc_t("lostcoords.ui.carousel.counter", index: "%{index}", count: count) if counter) } }
      tag.section(**lc_attributes(root, attributes)) do
        safe_join([ viewport, (lc_carousel_controls(count, start, dots, counter, previous_label, next_label) if count > 1) ].compact)
      end
    end

    private
      def lc_carousel_controls(count, start, dots, counter, previous_label, next_label)
        step = ->(direction, icon, disabled) do
          lc_icon_button((direction == :previous ? previous_label : next_label), icon: icon, variant: :secondary, shape: :round, aria: { disabled: (true if disabled) },
            data: { slot: "carousel-#{direction}", lc_carousel_target: direction, action: "lc-carousel##{direction}" })
        end
        dot_row = if dots
          tag.div(data: { slot: "carousel-dots" }) do
            safe_join((0...count).map do |index|
              tag.button(type: "button", aria: { label: lc_t("lostcoords.ui.carousel.go_to", index: index + 1), current: (true if index == start) },
                data: { slot: "carousel-dot", lc_carousel_target: "dot", action: "lc-carousel#go" })
            end)
          end
        end
        # The slides' own names and the status say where the reader is; the counter is for the eye.
        shown = tag.span(lc_t("lostcoords.ui.carousel.counter", index: start + 1, count: count), aria: { hidden: true }, data: { slot: "carousel-counter", lc_carousel_target: "counter", action: "turbo:before-morph-element->lc-carousel#keep" }) if counter
        status = tag.p(class: "lc-sr-only", role: "status", data: { slot: "carousel-status", lc_carousel_target: "status" })
        tag.div(data: { slot: "carousel-controls" }) do
          safe_join([ step.call(:previous, "chevron-left", start.zero?), dot_row, shown, step.call(:next, "chevron-right", start == count - 1), status ].compact)
        end
      end
  end
end
