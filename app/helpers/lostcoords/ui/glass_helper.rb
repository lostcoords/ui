module Lostcoords::Ui
  module Glass
    extend Component
    component classes: %w[lc-glass lc-glass--bar lc-glass--disc lc-glass--hud lc-glass--menu lc-glass--panel lc-glass--picker lc-glass--thick], slots: %w[glass],
      variables: %w[--lc-glass-bar-edge --lc-glass-edge --lc-glass-fill --lc-glass-hud-fill --lc-glass-hud-ink --lc-glass-hud-shadow --lc-glass-hud-solid --lc-glass-rim --lc-glass-shadow --lc-glass-solid]
    element :div, option: :as
    option :shape, "Its form; menu and picker lift further and go solid on phones, hud is the inverted glass of a toast", %i[bar panel disc menu picker hud]
    option :variant, "thick is nearly opaque on phones, for a bar that text scrolls under", %i[regular thick]
    option :as, "The element", default: :div
    removed :thick, "use variant: :thick", "0.18.0"
  end

  module GlassHelper
    # The floating control layer: chrome that sits over content, never a card or a section.
    def lc_glass(**options, &block)
      Glass.parse(options) => [ { shape:, variant:, as: }, attributes ]
      content_tag(as, (capture(&block) if block), **lc_attributes({ class: lc_glass_classes(shape, variant), data: { slot: "glass" } }, attributes))
    end

    private
      # The glass classes, for a component that is glass itself: a glass button, a toast, a menu panel.
      def lc_glass_classes(shape = :bar, variant = :regular)
        lc_class("lc-glass", shape, (variant unless variant == :regular))
      end
  end
end
