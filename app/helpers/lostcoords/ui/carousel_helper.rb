module Lostcoords::Ui
  module Carousel
    extend Component
    component classes: %w[lc-carousel], slots: %w[carousel carousel-controls carousel-dot carousel-dots carousel-next carousel-previous carousel-slide carousel-status carousel-viewport],
      variables: %w[--lc-carousel-gap --lc-carousel-slide-size], controllers: %w[lc-carousel], events: %w[lc-carousel:change]
    option :label, "Names the carousel, such as \"Photos of Sagyo Cafe\"", required: true
    option :viewport_attributes, "Attributes for the row that scrolls", default: {}
    pattern "carousel"
    aria "aria-roledescription", "carousel on the carousel, named by label:, and slide on each slide"
    aria "role=group", "Each slide, named by its place, such as 2 of 5"
    aria "aria-current", "true on the dot of the slide shown"
    aria "aria-disabled", "On Previous at the first slide and Next at the last"
    aria "role=status", "Reads out the slide a button moved to; a swipe isn't read out"
  end

  module CarouselHelper
    # Slides in a row that scrolls and snaps to each one, so a swipe or a trackpad is the browser's
    # own. It yields a builder; each `carousel.slide do … end` adds one, which reads "1 of 5".
    # Previous and next and a dot per slide scroll by a slide, in the reading direction; the current
    # slide comes from an IntersectionObserver, and each change dispatches lc-carousel:change with
    # { index }. It never moves on its own. Without JavaScript the row still scrolls and snaps, and
    # the buttons stay hidden.
    def lc_carousel(**options, &block)
      Carousel.parse(options) => [ { label:, viewport_attributes: }, attributes ]
      lc_label!(label, :label)
      parts = Parts::Carousel.new(self)
      capture(parts, &block) if block
      raise ArgumentError, "lc_carousel needs at least one slide" if parts.slides.empty?

      count = parts.slides.size
      slides = parts.slides.each_with_index.map do |(content, slide_attributes), index|
        defaults = { role: "group", aria: { roledescription: lc_t("lostcoords.ui.carousel.slide"), label: lc_t("lostcoords.ui.carousel.position", index: index + 1, count: count) },
          data: { slot: "carousel-slide", lc_carousel_target: "slide" } }
        tag.div(content, **lc_attributes(defaults, slide_attributes))
      end
      viewport = tag.div(safe_join(slides), **lc_attributes({ tabindex: 0, data: { slot: "carousel-viewport" } }, viewport_attributes, { data: { lc_carousel_target: "viewport" } }))
      root = { class: "lc-carousel", aria: { roledescription: lc_t("lostcoords.ui.carousel.carousel"), label: label }, data: { slot: "carousel", controller: "lc-carousel" } }
      tag.section(**lc_attributes(root, attributes)) do
        safe_join([ viewport, (lc_carousel_controls(count) if count > 1) ].compact)
      end
    end

    private
      def lc_carousel_controls(count)
        step = ->(direction, icon) do
          lc_icon_button(lc_t("lostcoords.ui.carousel.#{direction}"), icon: icon, variant: :secondary, shape: :circle, aria: { disabled: (true if direction == :previous) },
            data: { slot: "carousel-#{direction}", lc_carousel_target: direction, action: "lc-carousel##{direction}" })
        end
        dots = (1..count).map do |index|
          tag.button(type: "button", aria: { label: lc_t("lostcoords.ui.carousel.go_to", index: index), current: (true if index == 1) },
            data: { slot: "carousel-dot", lc_carousel_target: "dot", action: "lc-carousel#go" })
        end
        status = tag.p(class: "lc-sr-only", role: "status", data: { slot: "carousel-status", lc_carousel_target: "status" })
        tag.div(data: { slot: "carousel-controls" }) do
          safe_join([ step.call(:previous, "chevron-left"), tag.div(safe_join(dots), data: { slot: "carousel-dots" }), step.call(:next, "chevron-right"), status ])
        end
      end
  end
end
