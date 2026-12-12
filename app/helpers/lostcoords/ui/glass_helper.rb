module Lostcoords::Ui
  module Glass
    extend Component
    component classes: %w[lc-glass lc-glass--bar lc-glass--disc lc-glass--menu lc-glass--panel lc-glass--picker], slots: %w[glass],
      variables: %w[--lc-glass-bar-edge --lc-glass-edge --lc-glass-fill --lc-glass-rim --lc-glass-shadow --lc-glass-solid]
    element :div, option: :as
    option :variant, "Its look: bar a pill with a hairline, panel and menu rounded, disc a round button; menu and picker lift further and go solid on phones", %i[bar panel disc menu picker]
    option :as, "The element", default: :div
    removed :shape, "use variant:", "0.24.0"
    removed :variant, "drop it", "0.24.0", value: :regular
    removed :variant, "set --lc-glass-fill for a denser fill, such as max-sm:[--lc-glass-fill:…]", "0.24.0", value: :thick
    removed :variant, "drop it: a toast is plain glass, and lc_toast_region variant: sets its look", "0.25.0", value: :hud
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
