require_relative "toggle_group_helper"

module Lostcoords::Ui
  module Theme
    extend Component
    component helpers: %i[lc_theme_script lc_theme_switcher], classes: %w[lc-theme-icon],
      attributes: %w[data-lc-theme-choice data-lc-theme-icon data-lc-theme-key data-lc-theme-media data-lc-theme-switcher],
      events: %w[lc-theme:change]
    # What a person can choose, in the switcher's order, and the icon each shows.
    CHOICES = { "system" => "computer-desktop", "light" => "sun", "dark" => "moon" }.freeze
    STORAGE_KEY = "lostcoords_ui:theme"
    option :storage_key, "The localStorage key that keeps the choice", default: STORAGE_KEY, only: :lc_theme_script
    option :choice, "The choice your server saved, which wins over the browser's: system, light or dark", CHOICES.keys.map(&:to_sym), default: nil, only: :lc_theme_script
    option :nonce, "true takes the request's Content Security Policy nonce; a string is the nonce; false renders none", default: true, only: :lc_theme_script
    option :label, "Names the group", default: -> { Support.t("lostcoords.ui.theme.label") }, only: :lc_theme_switcher
    option :value, "The choice your server knows; without one the browser checks the stored choice", CHOICES.keys.map(&:to_sym), default: nil, only: :lc_theme_switcher
    option :name, "Its radios' name, for a form of yours; numbered by default, so two switchers on a page stay two groups; the menu's id starts with it", only: :lc_theme_switcher
    option :variant, "segmented shows the three choices; menu is one icon button, the choice's icon, that opens them as a menu", %i[segmented menu], default: :segmented, only: :lc_theme_switcher
    flag :icon_only, "Shows each choice as its icon, its label kept for assistive technology", only: :lc_theme_switcher
    pattern "radio", "Radio group"
    key %w[ArrowLeft ArrowRight], "In the segmented switcher, chooses the previous or next theme"
    key "Enter", "In variant: :menu, on the trigger, opens the themes as a menu; on a theme, chooses it"
    aria "role=radiogroup", "The segmented switcher of native radios, named by label:"
    aria "role=menuitemradio", "With variant: :menu, each theme, aria-checked on the one chosen"
  end

  module ThemeHelper
    # In the layout's <head>, before the stylesheet: applies the stored choice before the first
    # paint. <html> gets data-theme="light" or "dark" (the kit's dark theme is html[data-theme="dark"])
    # and data-lc-theme-choice="system", "light" or "dark". "system" follows the device's
    # appearance, now and, through `import "lostcoords/ui"`, as it changes. Neither attribute is
    # written when it already holds its value, so a server-rendered data-theme costs no restyle.
    def lc_theme_script(**options)
      Theme.parse(options, :lc_theme_script) => [ { storage_key:, choice:, nonce: }, attributes ]
      raise ArgumentError, "storage_key: must not be blank" if storage_key.blank?

      nonce = (request.content_security_policy_nonce if respond_to?(:request) && request) if nonce == true
      tag.script(lc_theme_source(choice&.to_s), **lc_attributes({ data: { lc_theme_key: storage_key }, nonce: (nonce || nil) }, attributes))
    end

    # A segmented toggle group of native radios: System, Light and Dark. A choice applies at once,
    # with no transition running while the page changes colour, is stored under lc_theme_script's
    # key and dispatches lc-theme:change with { choice, theme } from the switcher, for an app that
    # also saves it on the server. Every switcher on the page shows the current choice, through
    # Turbo visits and morphs. It carries no controller: `import "lostcoords/ui"` serves every
    # switcher from one listener on the document. variant: :menu is an icon button for a header,
    # showing the choice's icon, that opens the choices as an lc_menu of radios.
    def lc_theme_switcher(**options)
      Theme.parse(options, :lc_theme_switcher) => [ { label:, value:, name:, variant:, icon_only: }, attributes ]
      # Numbered within the render, so a page renders the same every time. A switcher that a frame
      # or a stream renders apart from the page needs a name: of its own.
      name ||= "lc-theme-#{@_lc_theme_switchers = (@_lc_theme_switchers || 0) + 1}"
      return lc_theme_menu(label, value&.to_s, name, attributes) if variant == :menu

      lc_toggle_group(label: label, name: name, value: value&.to_s, **lc_attributes({ data: { lc_theme_switcher: "" } }, attributes)) do
        safe_join(Theme::CHOICES.map { |choice, icon| lc_toggle_group_item(lc_t("lostcoords.ui.theme.#{choice}"), value: choice, icon: icon, icon_only: icon_only) })
      end
    end

    private
      # The trigger holds every choice's icon, and the stylesheet shows the one <html> names.
      def lc_theme_menu(label, value, name, attributes)
        icons = safe_join(Theme::CHOICES.map { |choice, icon| lc_icon(icon, class: "lc-theme-icon", data: { lc_theme_icon: choice }) })
        lc_menu(id: "#{name}-menu", label: label, trigger: icons, wrapper_attributes: { data: { lc_theme_switcher: "" } }, **attributes) do
          safe_join(Theme::CHOICES.map { |choice, icon| lc_menu_radio(lc_t("lostcoords.ui.theme.#{choice}"), value: choice, checked: value == choice, icon: icon) })
        end
      end

      # As short as it can read: it runs before the page paints, on every full load.
      def lc_theme_source(choice)
        <<~JS.squish.html_safe
          (function () {
            var root = document.documentElement, script = document.currentScript, choice = #{ERB::Util.json_escape(choice.to_json)};
            try { choice = choice || localStorage.getItem(script.dataset.lcThemeKey) } catch (error) {}
            if (choice !== "light" && choice !== "dark") choice = "system";
            var theme = choice === "system" ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : choice;
            if (root.getAttribute("data-theme") !== theme) root.setAttribute("data-theme", theme);
            if (root.getAttribute("data-lc-theme-choice") !== choice) root.setAttribute("data-lc-theme-choice", choice);
          })();
        JS
      end
  end
end
