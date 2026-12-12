module Lostcoords::Ui
  module Glass
    extend Component
  end

  module GlassHelper
    # The floating control layer: chrome that sits over content, never a card or a section.
    def lc_glass(**options, &block)
      Glass.parse(options) => [ { variant:, as: }, attributes ]
      content_tag(as, (capture(&block) if block), **lc_attributes({ class: lc_glass_classes(variant), data: { slot: "glass" } }, attributes))
    end

    private
      # The glass classes, for a component that is glass itself: a glass button, a toast, a menu panel.
      def lc_glass_classes(variant = :bar)
        lc_class("lc-glass", variant)
      end
  end
end
