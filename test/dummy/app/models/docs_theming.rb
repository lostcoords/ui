module DocsTheming
  COLORS = <<~CSS.strip.freeze
    :root {
      --primary: oklch(46% 0.14 155);
    }
    html[data-theme="dark"] {
      --primary: oklch(75% 0.14 155);
    }
  CSS
  FONTS = <<~CSS.strip.freeze
    :root {
      --font-sans: "Inter", ui-sans-serif, system-ui, sans-serif;
      --font-display: "Inter", ui-sans-serif, system-ui, sans-serif;
    }
  CSS
  SHAPE = <<~CSS.strip.freeze
    :root {
      --radius: 0.375rem;
      --lc-shadow: 0 2px 12px rgb(0 0 0 / 0.08);
    }

    html[data-theme="dark"] {
      --lc-shadow: 0 2px 12px rgb(0 0 0 / 0.3);
    }
  CSS

  SWITCH = <<~ERB.strip.freeze
    <%# app/views/layouts/application.html.erb, in <head> before the stylesheet %>
    <%= lc_theme_script %>

    <%# where people choose %>
    <%= lc_theme_switcher %>
  ERB
  SAVE = <<~ERB.strip.freeze
    <%# A pick applies at once, then goes to this address as a PATCH of theme=light, dark or system. %>
    <%= lc_theme_switcher persist_url: settings_theme_path, value: Current.user.theme %>
  ERB
  SAVE_CONTROLLER = <<~RUBY.strip.freeze
    # config/routes.rb: resource :theme, only: :update, path: "settings/theme"
    class ThemesController < ApplicationController
      def update
        theme = params[:theme].to_s.presence_in(%w[system light dark]) || "system"
        cookies.permanent[:theme] = theme
        Current.user&.update!(theme: theme)
        head :no_content
      end
    end
  RUBY
  OWN_SWITCH = <<~JS.strip.freeze
    import { resolveTheme, setTheme } from "lostcoords/ui/helpers/theme"

    // One button that flips between light and dark
    setTheme(resolveTheme() === "dark" ? "light" : "dark")
  JS

  Setting = DocsFoundations::Token

  # Every component's own --lc-* setting. Theme-wide ones are on the foundations page
  # (DocsFoundations::TOKENS and APPEARANCE); test/house_rules.rb checks that the two lists name every
  # public variable in the kit's contract once.
  # How a page restyles or places a kit component, and what the rules forbid.
  STYLING = <<~ERB.strip.freeze
    <%# Keep the button behaviour and adapt its corners and spacing. %>
    <%= lc_button "Save", variant: :secondary, size: :sm, class: "w-full rounded-md px-3 sm:w-auto" %>

    <%# A --lc-* variable restyles one component, or everything inside a wrapper. %>
    <%= lc_dialog id: "export", title: "Export", label: "Export", class: "[--lc-dialog-width:40rem]" do %>…<% end %>

    <%# Hide a kit control with the hidden attribute: its own display beats the hidden class. %>
    <%= lc_button "Undo", hidden: !@undoable %>

    <%# Your own element merges utilities with lc_tw, later classes winning. %>
    <div class="<%= lc_tw("flex gap-related p-inset", @extra) %>">…</div>
  ERB

  ASSETS = <<~ERB.strip.freeze
    <%# The dark logo loads only when a switch to dark is near, and the switch waits for it. %>
    <%= image_tag "logo-dark.svg", alt: "Atlas", width: 96, height: 24, loading: "lazy", class: "hidden dark:block", data: { lc_theme_asset: "dark" } %>

    <%# A page cached for every reader follows the device with no script. %>
    <html data-theme="system" data-lc-theme-choice="system">

    <%# The browser's bars take the page's background in every theme. %>
    <%= lc_theme_color_meta_tag %>
  ERB

  DARK_TOKENS = <<~CSS.strip.freeze
    /* Your own dark tokens answer data-theme="dark", and "system" on a dark device. */
    html {
      @variant lc-dark-tokens {
        --brand: oklch(75% 0.14 155);
      }
    }
  CSS

  SETTINGS = [
    Setting.new("Avatar", "--lc-avatar-size", "2rem", "Size of an avatar; size: sets it, and a stack sets it for every avatar inside"),
    Setting.new("Avatar", "--lc-avatar-bg", "a soft primary", "Fill behind initials; color: sets it from a name"),
    Setting.new("Avatar", "--lc-avatar-color", "a dark primary", "Initials"),
    Setting.new("Avatar", "--lc-avatar-font-size", "37.5% of the size", "Size of the initials"),
    Setting.new("Avatar", "--lc-avatar-tracking", "0.05em", "Letter spacing of the initials"),
    Setting.new("Avatar", "--lc-avatar-border", "0", "Width of the cutout around an avatar, in the fill of the surface it sits on; a stack sets it"),
    Setting.new("Avatar", "--lc-avatar-ring-gap", "2", "How far a ringed photo starts from the edge, in ring widths"),
    Setting.new("Avatar", "--lc-avatar-stack-overlap", "0.375rem", "How far each avatar in a stack covers the one before"),
    Setting.new("Avatar", "--lc-avatar-stack-padding", "0.25rem", "Padding around a stack's row"),
    Setting.new("Badge", "--lc-badge-bg", "the tone's soft fill; with the default tone, a card's tile fill or --muted", "Badge fill"),
    Setting.new("Badge", "--lc-badge-ink", "the tone's text", "Badge text and icon"),
    Setting.new("Button", "--lc-button-bg", "the variant's fill", "Button and icon button fill, a colour or a gradient"),
    Setting.new("Button", "--lc-button-ink", "the variant's text", "Button and icon button text and icon"),
    Setting.new("Button", "--lc-button-hover-bg", "the fill mixed 6% toward the text, or 4% for secondary hover", "Fill while hovered, pressed or open. Without it a gradient stays as it is"),
    Setting.new("Button", "--lc-button-hover-ink", "var(--lc-button-ink)", "Text while hovered or open"),
    Setting.new("Button", "--lc-button-padding", "4 spacing steps (3 at sm, 5 at lg)", "Inline padding of a button, an icon trimming half a step on its side; a chip that holds more takes less"),
    Setting.new("Button", "--lc-button-radius", "a pill", "Corners of a button and an icon button"),
    Setting.new("Card", "--lc-card-edge", "var(--border)", "Color of the line around a card"),
    Setting.new("Card", "--lc-card-edge-width", "0", "Width of the line around a card; tone: :destructive draws one"),
    Setting.new("Card", "--lc-card-padding", "var(--spacing-inset)", "Padding of a card and the gap between its children at padding: :md, which it passes on as --spacing-inset; sm is 1rem and lg 1.5rem"),
    Setting.new("Card", "--lc-card-padding-end", "the padding", "Inline-end padding, for a card whose action sits flush at that edge"),
    Setting.new("Card", "--lc-card-radius", "var(--radius-3xl)", "Corners of a card, such as 0 for one that runs to the edge of a phone"),
    Setting.new("Card", "--lc-card-shadow", "none", "Shadow under a card"),
    Setting.new("Card", "--lc-card-surface", "var(--card)", "Fill of a card at rest, such as var(--background) for an interactive card on the page's fill"),
    Setting.new("Card", "--lc-card-hover-surface", "var(--accent)", "Fill of an interactive card under the pointer or with data-hovered"),
    Setting.new("Glass", "--lc-glass-blur", "12px on phones, 24px from sm", "Blur radius of the backdrop behind a glass surface"),
    Setting.new("Glass", "--lc-glass-menu-edge", "var(--lc-glass-edge)", "Edge of a menu or picker, the shared edge unless set"),
    Setting.new("Glass", "--lc-glass-menu-rim", "var(--lc-glass-rim)", "Rim of a menu or picker, the shared rim unless set"),
    Setting.new("Glass", "--lc-glass-saturate", "180% on phones and 160% from sm in light, 140% in dark", "Saturation of the backdrop behind a glass surface; less keeps a coloured control behind it from smudging"),
    Setting.new("Spacing", "--lc-section-spacing", "clamp(2rem, 1.2rem + 2vw, 3rem)", "The step of gap-section, p-section and the section layouts, which a region sets to keep its own, such as 2rem in a narrow column"),
    Setting.new("Spacing", "--lc-region-spacing", "clamp(4rem, 2.9rem + 4vw, 6rem)", "The same for gap-region"),
    Setting.new("Skeleton", "--lc-skeleton-height", "4 spacing steps, a line of text", "Height of a skeleton, which height: sets"),
    Setting.new("Skeleton", "--lc-skeleton-radius", "var(--radius-xl)", "Corners of a skeleton, which shape: sets"),
    Setting.new("Dialog", "--lc-dialog-width", "32rem", "Width of a dialog from sm up; size: sets it, and a context dialog is 22rem"),
    Setting.new("Dialog", "--lc-dialog-body-padding", "var(--spacing-inset)", "Padding of a dialog's body; 0 lets a sidebar and a pane run to the dialog's edges"),
    Setting.new("Dialog", "--lc-remote-dialog-body-size", "24rem, capped at 55dvh", "Reserved height of the remote body. It stays the same as the content arrives and taller content scrolls"),
    Setting.new("Dialog", "--lc-dialog-title-font", "var(--font-display)", "Font of a dialog's title, such as a wordmark"),
    Setting.new("Dialog", "--lc-dialog-title-size", "var(--text-subheading)", "Size of a dialog's title"),
    Setting.new("Dialog", "--lc-dialog-title-leading", "var(--text-subheading--line-height)", "Line height of a dialog's title, such as 1 for a wordmark set solid"),
    Setting.new("Dialog", "--lc-dialog-origin", "center", "Where a context dialog grows from as it opens"),
    Setting.new("Sidebar", "--lc-sidebar-width", "16rem", "Width of the panel beside the workspace and in its side sheet"),
    Setting.new("Docs shell", "--lc-docs-shell-sidebar-width", "13rem", "Width of the sidebar, from lg"),
    Setting.new("Docs shell", "--lc-docs-shell-contents-width", "11rem", "Width of the contents column, from xl"),
    Setting.new("Sheet", "--lc-sheet-bg", "var(--popover)", "Fill of a phone sheet or floating dialog; a wide modal uses --background"),
    Setting.new("Sheet", "--lc-sheet-padding-block-end", "env(safe-area-inset-bottom)", "Padding under a sheet and a drawer; 0 where a sticky action bar of yours clears the home indicator"),
    Setting.new("Sheet", "--lc-sheet-radius", "3rem / 2.25rem", "Phone sheet top corners with continuous shape support / rounded fallback"),
    Setting.new("Snap sheet", "--lc-snap-sheet-*", "6rem, 50dvh, the screen less its top edge", "Visible height at each rest, in a length: --lc-snap-sheet-peek, --lc-snap-sheet-half and --lc-snap-sheet-full"),
    Setting.new("Dock", "--lc-dock-size", "4rem", "Height of the dock and its action"),
    Setting.new("Dock", "--lc-dock-bottom", "0.75rem or the safe area", "Distance from the bottom of the screen"),
    Setting.new("Dock", "--lc-dock-edge", "1rem or the safe area", "Distance from the sides of the screen"),
    Setting.new("Dock", "--lc-dock-room", "the dock's height and gaps", "Room the dock takes at the bottom, for the page's own bottom padding to read"),
    Setting.new("Emoji picker", "--lc-emoji-cell", "2.25rem; a touch target (2.75rem) on touch screens", "Smallest cell in the emoji grid"),
    Setting.new("Input", "--lc-field-edge", "color-mix(in oklab, var(--border) 70%, var(--input))", "The resting edge of outlined fields. Use var(--input) for a stronger edge or transparent with a contrasting --lc-field-fill. Hover and invalid states keep their own edges"),
    Setting.new("Input", "--lc-field-font-size", "1rem", "The text size of a text field, textarea and select, apart from the control's height (size:). Under 1rem, iOS zooms in as the field takes focus"),
    Setting.new("Icon badge", "--lc-icon-badge-size", "2.5rem", "Size of an icon badge; size: sets it"),
    Setting.new("Icon badge", "--lc-icon-badge-font-size", "half the size", "Size of the icon or emoji inside"),
    Setting.new("Navigation", "--lc-nav-indicator", "var(--accent)", "Fill that marks the current link"),
    Setting.new("Navigation", "--lc-nav-dock-indicator", "var(--lc-nav-indicator)", "The same mark in the dock"),
    Setting.new("Menu and popover", "--lc-panel-distance", "0.25rem", "How far a menu or popover travels toward its trigger as it opens; it comes from the side it opens on"),
    Setting.new("Menu and popover", "--lc-panel-scale", "0.98", "The size a menu or popover grows from as it opens"),
    Setting.new("Menu and popover", "--lc-panel-duration", "var(--lc-duration-enter-sm)", "How long a menu or popover takes to open"),
    Setting.new("Menu and popover", "--lc-panel-ease", "var(--lc-ease-decelerate)", "The easing of its opening, such as a spring"),
    Setting.new("Menu and popover", "--lc-panel-exit-duration", "var(--lc-duration-exit-sm)", "How long it takes to close"),
    Setting.new("Progress and meter", "--lc-progress-fill", "var(--primary)", "Fill of a progress bar with the default tone"),
    Setting.new("Progress and meter", "--lc-progress-track", "a 12% text tint", "Track behind a progress bar or a meter"),
    Setting.new("Progress and meter", "--lc-meter-fill", "var(--primary)", "Fill of a meter without low:, high: or optimum:"),
    Setting.new("Progress and meter", "--lc-meter-optimum", "var(--success)", "Fill of a graded meter in its best range"),
    Setting.new("Progress and meter", "--lc-meter-suboptimum", "var(--warning)", "Fill of a graded meter in the range beside its best"),
    Setting.new("Progress and meter", "--lc-meter-even-less-good", "var(--destructive)", "Fill of a graded meter in its worst range"),
    Setting.new("Picker panel", "--lc-picker-panel-width", "22rem", "Width of a picker panel from sm up; size: :lg makes it 28rem"),
    Setting.new("Reveal", "--lc-reveal-duration", "600ms", "How long lc_reveal takes to rise and fade in"),
    Setting.new("List motion", "--lc-motion-lit", "var(--accent)", "The colour a saved or added row is lit in, fading over 1.2 seconds"),
    Setting.new("List motion", "--lc-motion-gap", "0", "The space a row's open or close takes with it when rows are spaced by a margin of their own, as a negative length (-1rem for 1rem)"),
    Setting.new("Reveal", "--lc-reveal-distance", "1rem", "How far below its place lc_reveal starts"),
    Setting.new("Search", "--lc-search-backdrop", "var(--lc-scrim-veil)", "Veil over the blurred page behind an open search"),
    Setting.new("Search", "--lc-search-bar-bg", "glass; solid when anchored:", "Fill of the open search's field bar"),
    Setting.new("Search", "--lc-search-bar-height", "3.5rem, 4rem from sm; anchored:, its box's height", "Height of the open search's field bar"),
    Setting.new("Search", "--lc-search-panel-bg", "glass; solid when anchored:", "Fill of the results under the field"),
    Setting.new("Spinner", "--lc-spinner-color", "currentcolor", "The spinner's turning arc"),
    Setting.new("Spinner", "--lc-spinner-track", "transparent", "The quarter of the ring the arc leaves open"),
    Setting.new("Switch", "--lc-switch-thumb", "var(--background)", "Thumb of an unchecked switch; its track is --lc-switch-track"),
    Setting.new("Switch", "--lc-switch-checked-track", "var(--primary)", "Track of a checked switch"),
    Setting.new("Switch", "--lc-switch-checked-thumb", "var(--primary-foreground)", "Thumb of a checked switch"),
    Setting.new("Table", "--lc-table-rule", "var(--border)", "Color of the rules between rows"),
    Setting.new("Table", "--lc-table-selected", "a faint primary", "Fill of a selected row"),
    Setting.new("Toggle group", "--lc-toggle-selected-bg", "var(--background)", "Fill of the selected segment"),
    Setting.new("Toggle group", "--lc-toggle-selected-shadow", "an edge and a small shadow", "Edge and shadow of the selected segment"),
    Setting.new("Toggle group", "--lc-toggle-group-inset", "1 spacing step", "How far a scrolling pills row reaches past its group on the inline sides, and the padding that keeps a focus ring whole; the page's gutter runs it to the edge with its first pill on the gutter"),
    Setting.new("Rating", "--lc-rating-color", "var(--warning)", "Fill of the chosen and shown stars; the others are --input"),
    Setting.new("Carousel", "--lc-carousel-slide-size", "100%", "Width of a slide, as a share of the row; less shows the next slide's edge"),
    Setting.new("Carousel", "--lc-carousel-gap", "var(--spacing-related)", "Space between slides")
  ].freeze
end
