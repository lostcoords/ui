module Lostcoords::Ui
  module ButtonHelper
    # Disabled controls (:disabled or aria-disabled="true"), unless pending (aria-busy), drop their variant colours
    # for a faint tint and dim ink, so they read as unavailable on any surface.
    BUTTON_DISABLED =
      "lc-disabled:cursor-not-allowed lc-pending:cursor-progress lc-disabled:shadow-none " \
      "lc-disabled:[--lc-button-bg:color-mix(in_oklab,var(--foreground)_10%,transparent)] " \
      "lc-disabled:text-[color-mix(in_oklab,var(--foreground)_38%,transparent)]"

    BUTTON_BASE =
      "inline-flex items-center justify-center gap-related rounded-pill font-sans " \
      "whitespace-nowrap no-underline cursor-pointer " \
      "transition-[background-color,border-color,color,box-shadow,transform,translate,scale,filter] duration-(--lc-motion-control) ease-(--lc-ease-out) " \
      "motion-safe:lc-enabled:hover:-translate-y-px motion-safe:lc-enabled:active:translate-y-px active:shadow-none #{BUTTON_DISABLED} " \
      "[&_svg]:block [&_svg:not([class*='size-'])]:size-[1.1em] [&_svg]:shrink-0"

    # Height comes from the shared control sizes; an icon trims the padding on its side.
    BUTTON_SIZES = {
      sm: "#{TailwindHelper::CONTROL_SIZES[:sm]} px-3 has-[>[data-icon=inline-start]]:ps-2.5 has-[>[data-icon=inline-end]]:pe-2.5 text-label",
      md: "#{TailwindHelper::CONTROL_SIZES[:md]} px-4 has-[>[data-icon=inline-start]]:ps-3.5 has-[>[data-icon=inline-end]]:pe-3.5 text-label",
      lg: "#{TailwindHelper::CONTROL_SIZES[:lg]} px-5 has-[>[data-icon=inline-start]]:ps-4 has-[>[data-icon=inline-end]]:pe-4 text-body font-medium"
    }.freeze

    # One hover model. A filled control darkens its own fill by 6% of its ink on hover and press, and
    # keeps that fill while what it opens is open (aria-expanded). A ghost control has no fill to darken,
    # so it takes --accent, the hover fill of rows and menu items.
    # Written out whole, so Tailwind finds every class in this source. FILL_HOVER is the part without
    # the open state, for a toggle, which never opens anything.
    FILL_HOVER =
      "lc-enabled:hover:bg-[color-mix(in_oklab,var(--lc-button-bg,var(--secondary))_94%,var(--lc-button-ink,var(--foreground)))] " \
      "lc-enabled:active:bg-[color-mix(in_oklab,var(--lc-button-bg,var(--secondary))_94%,var(--lc-button-ink,var(--foreground)))]"
    BUTTON_HOVER =
      "#{FILL_HOVER} " \
      "aria-expanded:bg-[color-mix(in_oklab,var(--lc-button-bg,var(--secondary))_94%,var(--lc-button-ink,var(--foreground)))]"
    GHOST_HOVER =
      "lc-enabled:hover:bg-(--lc-button-bg,var(--accent)) lc-enabled:active:bg-(--lc-button-bg,var(--accent)) " \
      "aria-expanded:bg-(--lc-button-bg,var(--accent)) lc-enabled:hover:text-(--lc-button-ink,var(--foreground)) aria-expanded:text-(--lc-button-ink,var(--foreground))"

    BUTTON_VARIANTS = {
      primary: "border border-transparent [--lc-button-bg:var(--primary)] [--lc-button-ink:var(--primary-foreground)] bg-(--lc-button-bg) text-(--lc-button-ink) #{BUTTON_HOVER}",
      secondary: "border border-transparent [--lc-button-bg:var(--secondary)] [--lc-button-ink:var(--secondary-foreground)] bg-(--lc-button-bg) text-(--lc-button-ink) #{BUTTON_HOVER}",
      outline: "border border-border bg-transparent text-(--lc-button-ink,var(--foreground)) #{BUTTON_HOVER}",
      glass: "[--lc-button-bg:var(--_lc-glass-fill)] text-(--lc-button-ink,var(--foreground)) #{BUTTON_HOVER}",
      ghost: "border border-transparent bg-transparent text-muted-foreground #{GHOST_HOVER}",
      # The page's own fill, for a quiet control sitting on a card.
      inset: "border border-transparent [--lc-button-bg:var(--background)] bg-(--lc-button-bg) text-muted-foreground lc-enabled:hover:text-(--lc-button-ink,var(--foreground)) #{BUTTON_HOVER}",
      destructive: "border border-transparent [--lc-button-bg:color-mix(in_oklab,var(--destructive)_60%,black)] [--lc-button-ink:#fff] bg-(--lc-button-bg) text-(--lc-button-ink) #{BUTTON_HOVER}"
    }.freeze

    BUTTON_DESTRUCTIVE_INK = "text-destructive [--lc-button-ink:var(--destructive)]"
    BUTTON_DESTRUCTIVE_SOFT = "[--lc-button-bg:color-mix(in_oklab,var(--destructive)_12%,var(--background))]"

    # A tone recolours a variant without changing its emphasis, so a destructive action can stay quiet.
    BUTTON_TONES = {
      default: BUTTON_VARIANTS.transform_values { "" },
      destructive: {
        primary: "[--lc-button-bg:color-mix(in_oklab,var(--destructive)_60%,black)] [--lc-button-ink:#fff]",
        secondary: "#{BUTTON_DESTRUCTIVE_INK} #{BUTTON_DESTRUCTIVE_SOFT}",
        outline: "#{BUTTON_DESTRUCTIVE_INK} border-[color-mix(in_oklab,var(--destructive)_32%,var(--border))]",
        glass: BUTTON_DESTRUCTIVE_INK,
        ghost: "#{BUTTON_DESTRUCTIVE_INK} #{BUTTON_DESTRUCTIVE_SOFT}",
        inset: BUTTON_DESTRUCTIVE_INK,
        destructive: ""
      }
    }.freeze

    # A button that shows a value and opens a menu or a dialog to change it: its content is the
    # current value, then a chevron that turns while the popup is open (aria-expanded). It never takes
    # aria-pressed and never turns primary while open.
    SELECT_TRIGGER_BASE =
      "inline-flex items-center justify-start gap-related min-w-0 max-w-full rounded-pill border " \
      "font-sans text-start whitespace-nowrap no-underline cursor-pointer " \
      "transition-[background-color,border-color,color,box-shadow] duration-(--lc-motion-quick) ease-(--lc-ease-out) " \
      "lc-disabled:cursor-not-allowed lc-pending:cursor-progress lc-disabled:text-[color-mix(in_oklab,var(--foreground)_38%,transparent)] " \
      "[&_svg]:block [&_svg]:shrink-0 [&>[data-icon=inline-start]]:size-[1.1em] [&>[data-icon=inline-start]]:text-muted-foreground " \
      "[&>[data-icon=inline-end]]:ms-auto [&>[data-icon=inline-end]]:text-muted-foreground " \
      "motion-safe:[&>[data-icon=inline-end]]:transition-transform motion-safe:[&>[data-icon=inline-end]]:duration-(--lc-motion-quick) " \
      "aria-expanded:[&>[data-icon=inline-end]]:rotate-180"

    # :filled is the picker pill, for a compact value in a toolbar, header or sheet: the secondary fill,
    # 14px labels, the button hover. :field reads as a form field, outlined like lc_input, for a value
    # among text fields. :ghost has no fill until hovered or open (--accent), for a menu whose trigger is
    # a title or a nav label. A picked filter (data-active) fills with primary-soft, and in forced
    # colors, where fills are dropped, takes a Highlight edge.
    SELECT_TRIGGER_VARIANTS = {
      filled: "border-transparent [--lc-button-bg:var(--secondary)] bg-(--lc-button-bg) text-foreground text-label #{BUTTON_HOVER} " \
        "lc-disabled:[--lc-button-bg:color-mix(in_oklab,var(--foreground)_10%,transparent)] [&>[data-icon=inline-end]]:size-4 " \
        "data-active:[--lc-button-bg:color-mix(in_oklab,var(--primary)_12%,var(--background))] data-active:text-primary-soft-foreground " \
        "data-active:[&>[data-icon]]:text-current forced-colors:data-active:border-[Highlight]",
      field: "#{FormHelper::FIELD_EDGE} bg-transparent text-foreground text-base [&>[data-icon=inline-end]]:size-5 " \
        "not-aria-invalid:aria-expanded:border-[color-mix(in_oklab,var(--input),var(--foreground)_22%)]",
      ghost: "border-transparent bg-transparent text-foreground text-label [&>[data-icon=inline-end]]:size-4 " \
        "lc-enabled:hover:bg-accent lc-enabled:active:bg-accent aria-expanded:bg-accent " \
        "data-active:bg-primary-soft data-active:text-primary-soft-foreground data-active:[&>[data-icon]]:text-current " \
        "forced-colors:data-active:border-[Highlight]"
    }.freeze

    # The chevron side is a step tighter than the label side, as on a button with a trailing icon.
    SELECT_TRIGGER_PADDING = {
      sm: "ps-3 pe-2 has-[>[data-icon=inline-start]]:ps-2.5",
      md: "ps-4 pe-3 has-[>[data-icon=inline-start]]:ps-3.5",
      lg: "ps-5 pe-4 has-[>[data-icon=inline-start]]:ps-4"
    }.freeze

    SELECT_TRIGGER_POPUPS = %i[menu dialog].freeze

    SPLIT_BUTTON_BASE = "relative inline-flex max-w-full min-w-0 items-stretch"

    SPLIT_BUTTON_ACTION = "min-w-0 flex-1 rounded-e-none border-e-0"

    # The two halves press as one pill, so neither lifts on its own.
    SPLIT_BUTTON_PART = "motion-safe:lc-enabled:hover:translate-y-0 motion-safe:lc-enabled:active:translate-y-0"

    SPLIT_BUTTON_TOGGLE =
      "shrink-0 px-0 rounded-s-none aria-expanded:bg-[color-mix(in_oklab,var(--lc-button-bg,var(--secondary))_94%,var(--lc-button-ink,var(--foreground)))] [&_svg]:size-4 " \
      "motion-safe:[&_svg]:transition-transform motion-safe:[&_svg]:duration-(--lc-motion-quick) aria-expanded:[&_svg]:rotate-180"

    SPLIT_BUTTON_TOGGLE_WIDTHS = {
      sm: "w-control-sm",
      md: "w-control-md",
      lg: "w-control-lg"
    }.freeze

    # Outline halves already share a visible edge; filled and transparent halves draw one from their ink.
    SPLIT_BUTTON_DIVIDER = "border-s border-s-[color-mix(in_oklab,currentColor_24%,transparent)]"

    ICON_BUTTON_BASE =
      "lc-press inline-grid place-items-center shrink-0 border-0 bg-transparent " \
      "text-muted-foreground cursor-pointer no-underline " \
      "transition-[background-color,color,transform,scale] duration-(--lc-motion-quick) ease-(--lc-ease-out) " \
      "lc-enabled:hover:text-(--lc-button-ink,var(--foreground)) aria-expanded:text-(--lc-button-ink,var(--foreground)) " \
      "#{BUTTON_DISABLED} " \
      "[&_svg]:block [&_svg]:shrink-0"

    # A glass icon button is the floating action button: it lifts off the page with the large shadow.
    # The app positions it.
    ICON_BUTTON_FLOATING = "[--lc-glass-shadow:var(--lc-glass-rim),var(--lc-shadow-lg)]"

    ICON_BUTTON_SHAPES = {
      square: "rounded-xl lc-squircle",
      circle: "rounded-pill"
    }.freeze

    ICON_BUTTON_SIZES = {
      sm: "size-control-sm",
      md: "size-control-md",
      lg: "size-control-lg"
    }.freeze

    # The icon keeps about the same share of the button at every size; icon_size: picks another tier.
    ICON_BUTTON_ICON_SIZES = {
      sm: "[&_svg]:size-4.5",
      md: "[&_svg]:size-5",
      lg: "[&_svg]:size-6"
    }.freeze

    # A row action that stays out of the way until it is hovered, focused or open.
    ICON_BUTTON_QUIET =
      "focus-visible:text-foreground aria-expanded:text-foreground " \
      "motion-safe:[&_svg]:transition-transform motion-safe:[&_svg]:duration-(--lc-motion-control) motion-safe:[&_svg]:ease-(--lc-ease-out-expo) " \
      "motion-safe:lc-enabled:hover:[&_svg]:scale-125 motion-safe:focus-visible:[&_svg]:scale-125 motion-safe:aria-expanded:[&_svg]:scale-125"

    def lc_button_class(variant: :primary, tone: :default, size: :md, block: false, extra: nil)
      variant = lc_option!(:variant, variant, BUTTON_VARIANTS.keys)
      tone = lc_option!(:tone, tone, BUTTON_TONES.keys)
      size = lc_option!(:size, size, BUTTON_SIZES.keys)
      lc_tw(
        BUTTON_BASE,
        BUTTON_SIZES.fetch(size),
        (lc_glass_class(shape: :bar) if variant == :glass),
        BUTTON_VARIANTS.fetch(variant),
        BUTTON_TONES.fetch(tone).fetch(variant),
        ("w-full" if block),
        extra
      )
    end

    # The look of lc_select_trigger, for markup it cannot render.
    def lc_select_trigger_class(variant: :filled, size: :md, block: false, extra: nil)
      variant = lc_option!(:variant, variant, SELECT_TRIGGER_VARIANTS.keys)
      size = lc_option!(:size, size, TailwindHelper::CONTROL_SIZES.keys)
      lc_tw(SELECT_TRIGGER_BASE, TailwindHelper::CONTROL_SIZES.fetch(size), SELECT_TRIGGER_PADDING.fetch(size), SELECT_TRIGGER_VARIANTS.fetch(variant), ("w-full" if block), extra)
    end

    # The base is already a ghost button, so variant: :ghost adds nothing; tone: recolours any variant.
    def lc_icon_button_class(shape: :circle, size: :md, icon_size: size, variant: :ghost, tone: :default, extra: nil)
      shape = lc_option!(:shape, shape, ICON_BUTTON_SHAPES.keys)
      size = lc_option!(:size, size, ICON_BUTTON_SIZES.keys)
      icon_size = lc_option!(:icon_size, icon_size, ICON_BUTTON_ICON_SIZES.keys)
      variant = lc_option!(:variant, variant, BUTTON_VARIANTS.keys)
      tone = lc_option!(:tone, tone, BUTTON_TONES.keys)
      lc_tw(
        ICON_BUTTON_BASE,
        ICON_BUTTON_SHAPES.fetch(shape),
        ICON_BUTTON_SIZES.fetch(size),
        ICON_BUTTON_ICON_SIZES.fetch(icon_size),
        (lc_glass_class(shape: :bar, extra: ICON_BUTTON_FLOATING) if variant == :glass),
        (variant == :ghost ? GHOST_HOVER : BUTTON_VARIANTS.fetch(variant)),
        BUTTON_TONES.fetch(tone).fetch(variant),
        extra
      )
    end
  end
end
