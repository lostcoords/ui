module Lostcoords::Ui
  module Glass
    extend Component
    component classes: %w[lc-glass lc-glass--bar lc-glass--disc lc-glass--hud lc-glass--menu lc-glass--panel lc-glass--picker lc-glass--thick], slots: %w[glass],
      variables: %w[--lc-glass-bar-edge --lc-glass-edge --lc-glass-fill --lc-glass-hud-fill --lc-glass-hud-ink --lc-glass-hud-shadow --lc-glass-hud-solid --lc-glass-rim --lc-glass-shadow --lc-glass-solid]
    element :div, option: :as
    option :variant, "Its look: bar a pill with a hairline, panel and menu rounded, disc a round button; menu and picker lift further and go solid on phones, hud is the inverted glass of a toast", %i[bar panel disc menu picker hud]
    option :as, "The element", default: :div
    removed :shape, "use variant:", "0.24.0"
    removed :variant, "drop it", "0.24.0", value: :regular
    removed :variant, "set --lc-glass-fill for a denser fill, such as max-sm:[--lc-glass-fill:…]", "0.24.0", value: :thick
  end

  module GlassHelper
    # The floating control layer: chrome that sits over content, never a card or a section.
    def lc_glass(**options, &block)
      Glass.parse(options) => [ { variant:, as: }, attributes ]
      content_tag(as, (capture(&block) if block), **lc_attributes({ class: lc_glass_classes(variant), data: { slot: "glass" } }, attributes))
    end

    private
      # The glass classes, for a component that is glass itself: a glass button, a toast, a menu panel.
      # thick: is the dock's and the docked nav's, nearly opaque on phones.
      def lc_glass_classes(variant = :bar, thick: false)
        lc_class("lc-glass", variant, (:thick if thick))
      end
  end
end
