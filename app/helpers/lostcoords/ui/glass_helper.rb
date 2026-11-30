module Lostcoords::Ui
  module Glass
    # :menu and :picker lift further and go solid on phones; :hud is the inverted glass of a toast.
    SHAPES = %i[bar panel disc menu picker hud].freeze
    VARIANTS = %i[regular thick].freeze
  end

  module GlassHelper
    # The floating control layer: chrome that sits over content, never a card or a section.
    # variant: :thick is nearly opaque on phones, for a bar that text scrolls under.
    def lc_glass(shape: :bar, variant: :regular, as: :div, **attributes, &block)
      content_tag(as, (capture(&block) if block), **lc_attributes({ class: lc_glass_classes(shape, variant), data: { slot: "glass" } }, attributes))
    end

    private
      # The glass classes, for a component that is glass itself: a glass button, a toast, a menu panel.
      def lc_glass_classes(shape = :bar, variant = :regular)
        variant = lc_option!(:variant, variant, Glass::VARIANTS)
        lc_class("lc-glass", lc_option!(:shape, shape, Glass::SHAPES), (variant unless variant == :regular))
      end
  end
end
