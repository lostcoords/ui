
module DocsFoundations
  Token = Data.define(:group, :name, :default, :controls)
  COLORS = KitTokens::COLORS.map do |name, description|
    Token.new("Colors", name, nil, description)
  end.freeze

  APPEARANCE = [
    Token.new("Shape and density", "--radius", "0.5rem", "Every corner radius; rounded-sm to rounded-3xl and rounded-pill scale from it"),
    Token.new("Shape and density", "--spacing-inset", "1.25rem", "Card, dialog and popover padding"),
    Token.new("Controls", "--spacing-control-sm", "2rem", "Small control height (h-control-sm), on every pointer"),
    Token.new("Controls", "--spacing-control-md", "2.5rem", "Default control height (h-control-md), on every pointer"),
    Token.new("Controls", "--spacing-control-lg", "3rem", "Large control height (h-control-lg), on every pointer"),
    Token.new("Controls", "--spacing-target", "2.75rem", "Smallest touch target: a smaller control is hit over an invisible layer this size on touch screens (lc-target)"),
    Token.new("Controls", "--lc-switch-track", nil, "Track of an unchecked switch: a tint of the text color, 3:1 against the page and a card"),
    Token.new("Controls", "--lc-toggle-track", nil, "Track of a segmented control: a tint of the text color, one step off whatever it sits on"),
    Token.new("Controls", "--lc-field-fill", nil, "Fill of a text field and a skeleton line where no card gives one (--lc-tile-bg): a wash of the text color, so they show on any surface"),
    Token.new("Controls", "--lc-pill-bg", "var(--accent)", "Resting fill of chips and filled select triggers; cards, list groups, dialogs and popovers set it to --secondary"),
    Token.new("Gray scale", "--lc-gray-1", nil, "Page background"),
    Token.new("Gray scale", "--lc-gray-2", nil, "Cards and subtle fills"),
    Token.new("Gray scale", "--lc-gray-3", nil, "Hover fills"),
    Token.new("Gray scale", "--lc-gray-4", nil, "Secondary buttons and chips"),
    Token.new("Gray scale", "--lc-gray-5", nil, "Stronger fills"),
    Token.new("Gray scale", "--lc-gray-6", nil, "Borders and dividers"),
    Token.new("Gray scale", "--lc-gray-7", nil, "Stronger borders"),
    Token.new("Gray scale", "--lc-gray-9", nil, "Field borders and solid fills"),
    Token.new("Gray scale", "--lc-gray-10", nil, "Solid fills, hovered"),
    Token.new("Gray scale", "--lc-gray-11", nil, "Secondary text"),
    Token.new("Gray scale", "--lc-gray-12", nil, "Text"),
    Token.new("Shadows", "--lc-shadow-sm", nil, "Small surface shadow"),
    Token.new("Shadows", "--lc-shadow", nil, "Default floating surface shadow"),
    Token.new("Shadows", "--lc-shadow-lg", nil, "Large floating surface shadow"),
    Token.new("Shadows", "--lc-shadow-sheet", nil, "Shadow above a sheet on a phone"),
    Token.new("Surfaces", "--lc-hairline", nil, "Width of dividers and outlines: one device pixel on 2x and 3x screens, else 1px"),
    Token.new("Surfaces", "--lc-hairline-color", "var(--border)", "Color of the lc-hairline utilities on an element and its children"),
    Token.new("Surfaces", "--lc-surface", "var(--background)", "Fill of the surface underneath, set by cards, list groups, row links and glass; avatar cutouts and filled fields read it"),
    Token.new("Surfaces", "--lc-tile-bg", "var(--muted)", "Fill of badges, alerts, icon badges, filled fields and skeleton lines; a card sets it to --background so they stand off it"),
    Token.new("Surfaces", "--lc-row-hover-bg", "var(--accent)", "Fill of a row, chip or menu item while hovered or pressed; a destructive item sets it to the destructive tint"),
    Token.new("Glass", "--lc-glass-fill", nil, "Translucent panel fill"),
    Token.new("Glass", "--lc-glass-edge", nil, "Translucent panel border"),
    Token.new("Glass", "--lc-glass-bar-edge", nil, "Border of a glass bar and a glass button"),
    Token.new("Glass", "--lc-glass-rim", nil, "Inner highlight along a glass surface's top edge"),
    Token.new("Glass", "--lc-glass-shadow", nil, "Rim and shadow of a glass surface"),
    Token.new("Glass", "--lc-glass-solid", "var(--background)", "Opaque fill used instead of glass for readers who ask for less transparency or more contrast"),
    Token.new("Glass", "--lc-glass-hud-fill", nil, "Fill of the hud glass shape"),
    Token.new("Glass", "--lc-glass-hud-ink", nil, "Text on the hud glass shape"),
    Token.new("Glass", "--lc-glass-hud-shadow", nil, "Edge and shadow of the hud glass shape"),
    Token.new("Glass", "--lc-glass-hud-solid", nil, "Opaque hud fill for less transparency or more contrast"),
    Token.new("Overlays", "--lc-scrim", nil, "Dialog backdrop"),
    Token.new("Overlays", "--lc-scrim-soft", nil, "Backdrop of a context dialog, opened beside its trigger"),
    Token.new("Overlays", "--lc-scrim-sheet", nil, "Sheet backdrop"),
    Token.new("Overlays", "--lc-scrim-veil", nil, "Light veil behind full-screen search, so the blurred page shows through"),
    Token.new("Overlays", "--lc-toast-offset", nil, "Distance from the screen edges to the toasts, on top of the safe area"),
    Token.new("Overlays", "--lc-toast-offset-top", "var(--lc-toast-offset)", "The same distance from the top edge alone, such as below a header"),
    Token.new("Overlays", "--lc-toast-offset-bottom", "var(--lc-toast-offset)", "The same distance from the bottom edge alone, such as above a dock"),
    Token.new("Motion", "--lc-motion-quick", nil, "Hover and press feedback on rows and icon controls"),
    Token.new("Motion", "--lc-motion-control", nil, "Button interaction time"),
    Token.new("Motion", "--lc-motion-feedback", nil, "Label and icon swaps, panels opening"),
    Token.new("Motion", "--lc-press-scale", nil, "How far a pressed icon control shrinks"),
    Token.new("Motion", "--lc-ease-out", nil, "Easing of control feedback"),
    Token.new("Motion", "--lc-ease-out-expo", nil, "Easing of panels and dialogs opening"),
    Token.new("Motion", "--lc-ease-sheet", nil, "Easing of a sheet moving between rests"),
    Token.new("Motion", "--lc-sheet-duration", nil, "Sheet opening time"),
    Token.new("Motion", "--lc-sheet-exit-duration", nil, "Sheet closing time")
  ].freeze

  TOKENS = [
    Token.new("Fonts", "--font-display", "var(--font-sans)", "Heading font family"),
    Token.new("Fonts", "--font-sans", "Tailwind's sans stack", "Body font family"),
    Token.new("Fonts", "--font-mono", "Tailwind's mono stack", "Code font family"),
    Token.new("Fonts", "--font-eyebrow", "var(--font-mono)", "Eyebrow font family; Japanese text uses --font-sans"),
    Token.new("Fonts", "--font-japanese", '"Hiragino Sans", "Yu Gothic", "YuGothic", "Meiryo", ui-sans-serif, system-ui, sans-serif', "Font family for Japanese text"),
    Token.new("Type roles", "--text-display", "2.25rem / 2.5rem", "Hero text (text-display)"),
    Token.new("Type roles", "--text-title", "1.875rem / 2.25rem", "Page title (text-title)"),
    Token.new("Type roles", "--text-heading", "1.25rem / 1.75rem", "Section title (text-heading)"),
    Token.new("Type roles", "--text-subheading", "1.125rem / 1.5rem", "Card and dialog title (text-subheading)"),
    Token.new("Type roles", "--text-body", "1rem / 1.5rem", "Body text (text-body)"),
    Token.new("Type roles", "--text-small", "0.875rem / 1.25rem", "Hints and secondary text (text-small)"),
    Token.new("Type roles", "--text-label", "0.875rem / 1.25rem", "Labels, buttons and menu items (text-label)"),
    Token.new("Type roles", "--text-caption", "0.75rem / 1rem", "Metadata and table headers (text-caption)"),
    Token.new("Type roles", "--text-eyebrow", "0.75rem / 1rem", "Uppercase kickers and column labels (text-eyebrow)"),
    Token.new("Spacing", "--spacing-tight", "0.25rem", "Icon and label (gap-tight)"),
    Token.new("Spacing", "--spacing-related", "0.5rem", "Label and control, button groups (gap-related)"),
    Token.new("Spacing", "--spacing-heading", "0.75rem", "Heading and its content (gap-heading)"),
    Token.new("Spacing", "--spacing-content", "1rem", "Blocks and fields (gap-content)"),
    Token.new("Spacing", "--spacing-inset", "var(--spacing-inset)", "Container padding and the gaps between its blocks (p-inset)"),
    Token.new("Spacing", "--spacing-section", "2rem", "Page sections (gap-section)"),
    Token.new("Layout and reading", "--spacing-gutter", "clamp(1rem, 3vw, 1.5rem)", "Page container side padding (px-gutter)"),
    Token.new("Layout and reading", "--container-page", "75rem", "Maximum page container width (max-w-page)"),
    Token.new("Layout and reading", "--container-form", "32rem", "Maximum form container width (max-w-form)"),
    Token.new("Layout and reading", "--container-reading", "65ch", "Maximum reading width (max-w-reading)"),
    Token.new("Layout and reading", "--lc-reading-size", "1rem", "Reading text size"),
    Token.new("Layout and reading", "--lc-reading-leading", "1.75", "Reading text line height"),
    Token.new("Layout and reading", "--lc-reading-flow", "1.25em", "Space between reading blocks"),
    Token.new("Layout and reading", "--lc-reading-heading-leading", "1.25", "Reading heading line height. Japanese headings use 1.4."),
    Token.new("Layout and reading", "--lc-reading-h1-size", "2.25em", "Size of an h1 in reading content, in em of the text"),
    Token.new("Layout and reading", "--lc-reading-h2-size", "1.5em", "Size of an h2 in reading content"),
    Token.new("Layout and reading", "--lc-reading-h3-size", "1.25em", "Size of an h3 in reading content"),
    Token.new("Layout and reading", "--lc-reading-marker", "var(--muted-foreground)", "Colour of the bullets and numbers in reading content"),
    Token.new("Layout and reading", "--lc-text-ink", "var(--foreground)", "Ink of a default-tone lc_text, set on it or around it, such as an unknown value's own"),
    Token.new("Layout and reading", "--lc-reading-measure", "65ch", "Maximum line length of lc_prose"),
    Token.new("Layout and reading", "--lc-app-header-scrolled", "0", "Whether the page under lc_app_header has scrolled: 0 at the top, 1 from 8px down, switched by the scroll with no script. The glass fades in by it; read it, with a transition, to move your own header content with it. Where scroll-driven animation is missing it is 1"),
    Token.new("Layout and reading", "--lc-app-header-bar-width", "var(--container-page)", "The widest lc_app_header's bar gets, for one that lines up with the page's own columns"),
    Token.new("Layout and reading", "--lc-app-header-bar-inset-start", "0", "How far the bar's content steps in from its start edge as the page scrolls and the glass fades in, for a variant: :bar narrower than the page; with -end for the other edge"),
    Token.new("Layout and reading", "--lc-app-header-bar-inset-end", "0", "As --lc-app-header-bar-inset-start, on the end edge"),
    Token.new("Layout and reading", "--lc-app-header-padding-block-start", "3 spacing steps, or the notch", "The room above the lc_app_header's bar"),
    Token.new("Layout and reading", "--lc-app-header-padding-block-end", "4 spacing steps", "The room below the lc_app_header's bar"),
    Token.new("Layout and reading", "--lc-sticky-offset", "0", "Room a sticky header takes at the top: the page's scroll padding clears it and sticky columns start below it. lc_app_header sets it"),
    Token.new("Layout and reading", "--lc-anchor-gap", "1.5rem", "Space kept above an anchored heading scrolled to by a link")
  ].freeze

  OVERRIDE = <<~CSS.strip.freeze
    .report-page {
    	--primary: oklch(46% 0.14 155);
    	--spacing-inset: 1.5rem;
    	--text-title: 2rem;
    }
  CSS
end
