# The theme tokens a host sets, with what each is for.
module KitTokens
  THEME_PATH = Lostcoords::Ui::Engine.root.join("packages/ui/css/theme.css").to_s
  DECLARATION = /(?<![\w-])(--[\w-]+)\s*:/
  COLORS = {
    "--background" => "Page background",
    "--foreground" => "Main text and headings",
    "--card" => "Cards and grouped content",
    "--card-foreground" => "Text on cards",
    "--popover" => "Menus, popovers and dialogs",
    "--popover-foreground" => "Text on menus, popovers and dialogs",
    "--primary" => "Primary actions, links, selected states and keyboard focus",
    "--primary-foreground" => "Text and icons on a solid primary background",
    "--secondary" => "Filled controls on cards, list groups, dialogs and popovers",
    "--secondary-foreground" => "Text on secondary buttons",
    "--muted" => "Subtle backgrounds: badges and code",
    "--muted-foreground" => "Secondary text, hints and placeholders",
    "--accent" => "Filled controls on the page, hovered rows, menu items and inline code",
    "--accent-foreground" => "Text on accent backgrounds",
    "--destructive" => "Errors and destructive actions",
    "--success" => "Successful actions and positive feedback",
    "--warning" => "Warnings and items needing attention",
    "--border" => "Dividers and outlines, drawn one device pixel thick",
    "--input" => "Field borders: text fields, selects and text areas",
    "--ring" => "Keyboard focus ring; unset, it follows --primary"
  }.freeze
  FONTS = %w[--font-sans --font-display --font-mono --font-japanese].freeze

  def self.names
    (COLORS.keys + FONTS).sort
  end
end
