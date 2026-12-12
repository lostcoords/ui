require_relative "toggle_group_helper"

module Lostcoords::Ui
  module Theme
    extend Component
    component helpers: %i[lc_theme_script lc_theme_switcher lc_theme_color_meta_tag], classes: %w[lc-theme-icon], variants: %w[lc-dark-tokens],
      attributes: %w[data-lc-theme-asset data-lc-theme-choice data-lc-theme-color data-lc-theme-color-source data-lc-theme-dark-reader data-lc-theme-default data-lc-theme-icon data-lc-theme-key data-lc-theme-media data-lc-theme-persist-url data-lc-theme-switcher]
    event "lc-theme:change", "The theme changed", detail: { choice: "light, dark or system", theme: "light or dark, as shown" }
    element :script, only: :lc_theme_script
    element :div, :button, via: %i[lc_toggle_group lc_menu lc_menu_checkbox lc_icon_button], only: :lc_theme_switcher
    element :meta, only: :lc_theme_color_meta_tag
    # What a person can choose, in the switcher's order, and the icon each shows.
    CHOICES = { "system" => "computer-desktop", "light" => "sun", "dark" => "moon" }.freeze
    STORAGE_KEY = "lostcoords_ui:theme"
    # The page's own theme, which a visit brings with its <head> (lc_theme_script force:).
    FORCED = "lc-theme".freeze
    option :storage_key, "The localStorage key that keeps the choice", default: STORAGE_KEY, only: :lc_theme_script
    option :choice, "The choice your server saved, which wins over the browser's: system, light or dark", CHOICES.keys.map(&:to_sym), default: nil, only: :lc_theme_script
    option :default, "The choice of a person who has made none: system follows the device; light or dark never does until they choose system", CHOICES.keys.map(&:to_sym), default: :system, only: :lc_theme_script
    option :force, "This page's theme whatever the choice, light or dark, through Turbo visits too (a light-only public page); nil follows the choice", %i[light dark], default: nil, only: :lc_theme_script
    flag :dark_reader, "Dark Reader's dark mode (data-darkreader-scheme=\"dark\" on <html>) turns the kit's dark theme on", only: :lc_theme_script
    option :nonce, "true takes the request's Content Security Policy nonce; a string is the nonce; false renders none", default: true, only: :lc_theme_script
    option :label, "Names the group; toggle and switch are named Dark theme by default", default: nil, only: :lc_theme_switcher
    option :value, "The choice your server knows; without one the browser checks the stored choice", CHOICES.keys.map(&:to_sym), default: nil, only: :lc_theme_switcher
    option :name, "Its radios' name, for a form of yours; numbered by default, so two switchers on a page stay two groups; the menu's id starts with it", only: :lc_theme_switcher
    option :persist_url, "Where a pick is also saved: the choice goes to it as a PATCH of theme=<choice>, with the CSRF token when the page has one, for an app that keeps the theme in a cookie or its server prefs because its anonymous HTML is cached; a failure shows the request toast", default: nil, only: :lc_theme_switcher
    option :variant, "segmented shows the three choices; menu is one icon button, the choice's icon, that opens them as a menu; toggle is one icon button, pressed while the page is dark, that flips light and dark; switch is a menu item (in an lc_menu) that does the same", %i[segmented menu toggle switch], default: :segmented, only: :lc_theme_switcher
    flag :icon_only, "Shows each choice as its icon, its label kept for assistive technology", only: :lc_theme_switcher
    option :content, "The colour the browser's bars take before the script reads the page's background", default: "#ffffff", only: :lc_theme_color_meta_tag
    pattern "radio", "Radio group"
    key %w[ArrowLeft ArrowRight], "In the segmented switcher, chooses the previous or next theme"
    key "Enter", "In variant: :menu, on the trigger, opens the themes as a menu; on a theme, chooses it. On variant: :toggle or :switch, flips light and dark"
    aria "role=radiogroup", "The segmented switcher of native radios, named by label:"
    aria "role=menuitemradio", "With variant: :menu, each theme, aria-checked on the one chosen"
    aria "aria-pressed", "With variant: :toggle, true while the page is dark"
    aria "role=menuitemcheckbox", "With variant: :switch, aria-checked while the page is dark"
  end

  module ThemeHelper
    # In the layout's <head>, before the stylesheet: applies the stored choice before the first
    # paint. <html> gets data-theme="light" or "dark" (the kit's dark theme is html[data-theme="dark"])
    # and data-lc-theme-choice="system", "light" or "dark". "system" follows the device's
    # appearance, now and, through `import "lostcoords/ui"`, as it changes. Neither attribute is
    # written when it already holds its value, so a server-rendered data-theme costs no restyle.
    # force: renders <meta name="lc-theme"> before it: the page shows that theme, and a Turbo visit
    # to a page without one gives the choice back.
    def lc_theme_script(**options)
      Theme.parse(options, :lc_theme_script) => [ { storage_key:, choice:, default:, force:, dark_reader:, nonce: }, attributes ]
      raise ArgumentError, "storage_key: must not be blank" if storage_key.blank?

      nonce = (request.content_security_policy_nonce if respond_to?(:request) && request) if nonce == true
      data = { lc_theme_key: storage_key, lc_theme_default: (default.to_s unless default == :system), lc_theme_dark_reader: ("" if dark_reader) }
      script = tag.script(lc_theme_source(choice&.to_s), **lc_attributes({ data: data, nonce: (nonce || nil) }, attributes))
      force ? safe_join([ tag.meta(name: Theme::FORCED, content: force), script ]) : script
    end

    # A segmented toggle group of native radios: System, Light and Dark. A choice applies at once,
    # with no transition running while the page changes colour, is stored under lc_theme_script's
    # key and dispatches lc-theme:change with { choice, theme } from the switcher, for an app that
    # also saves it on the server. Every switcher on the page shows the current choice, through
    # Turbo visits and morphs. It carries no controller: `import "lostcoords/ui"` serves every
    # switcher from one listener on the document. variant: :menu is an icon button for a header,
    # showing the choice's icon, that opens the choices as an lc_menu of radios. variant: :toggle is
    # an icon button that flips the page between light and dark in one press, a moon while light
    # and a sun while dark; variant: :switch is the same choice as a switch row inside an lc_menu.
    # persist_url: also saves each pick on the server, for an app whose anonymous HTML is cached
    # (see lc_theme_color_meta_tag's page-level source and helpers/theme).
    def lc_theme_switcher(**options)
      Theme.parse(options, :lc_theme_switcher) => [ { label:, value:, name:, persist_url:, variant:, icon_only: }, attributes ]
      return lc_theme_toggle(label, value&.to_s, variant, persist_url, attributes) if %i[toggle switch].include?(variant)

      # Numbered within the render, so a page renders the same every time. A switcher that a frame
      # or a stream renders apart from the page needs a name: of its own.
      name ||= "lc-theme-#{@_lc_theme_switchers = (@_lc_theme_switchers || 0) + 1}"
      label ||= lc_t("lostcoords.ui.theme.label")
      return lc_theme_menu(label, value&.to_s, name, persist_url, attributes) if variant == :menu

      lc_toggle_group(label: label, name: name, value: value&.to_s, **lc_attributes({ data: { lc_theme_switcher: "", lc_theme_persist_url: persist_url } }, attributes)) do
        safe_join(Theme::CHOICES.map { |choice, icon| lc_toggle_group_item(lc_t("lostcoords.ui.theme.#{choice}"), value: choice, icon: icon, icon_only: icon_only) })
      end
    end

    # In the layout's <head>: one theme-color the kit keeps on the page's background (the body's
    # computed background-color) in every theme, so the browser's bars match the page with no
    # colour written twice. content: is what they show until the script has read it. A page whose top
    # is its own colour (a hero) puts data-lc-theme-color-source on that element, and the bars follow
    # its background instead of the body's.
    def lc_theme_color_meta_tag(**options)
      Theme.parse(options, :lc_theme_color_meta_tag) => [ { content: }, attributes ]
      tag.meta(**lc_attributes({ name: "theme-color", content: content, data: { lc_theme_color: "" } }, attributes))
    end

    private
      # The trigger holds every choice's icon, and the stylesheet shows the one <html> names.
      def lc_theme_menu(label, value, name, persist_url, attributes)
        icons = safe_join(Theme::CHOICES.map { |choice, icon| lc_icon(icon, class: "lc-theme-icon", data: { lc_theme_icon: choice }) })
        lc_menu(id: "#{name}-menu", label: label, trigger: icons, **lc_attributes({ data: { lc_theme_switcher: "", lc_theme_persist_url: persist_url } }, attributes)) do
          safe_join(Theme::CHOICES.map { |choice, icon| lc_menu_radio(lc_t("lostcoords.ui.theme.#{choice}"), value: choice, checked: value == choice, icon: icon) })
        end
      end

      # One name, Dark theme, and its state: pressed or checked while the page is dark. The button
      # holds a moon and a sun, and the stylesheet shows the one <html>'s theme calls for.
      def lc_theme_toggle(label, value, variant, persist_url, attributes)
        label ||= lc_t("lostcoords.ui.theme.dark_theme")
        dark = (value == "dark").to_s
        if variant == :switch
          return lc_menu_checkbox(label, icon: "moon", variant: :switch, checked: value == "dark", **lc_attributes({ data: { lc_theme_switcher: "switch", lc_theme_persist_url: persist_url } }, attributes))
        end

        attributes = lc_normalize_attributes(attributes)
        wiring = lc_attributes({ aria: { pressed: dark }, data: { lc_theme_switcher: "toggle", lc_theme_persist_url: persist_url } }, attributes.delete(:button_attributes) || {})
        lc_icon_button(label, **attributes, button_attributes: wiring) do
          safe_join(%w[moon sun].map { |icon| lc_icon(icon, class: "lc-theme-icon", data: { lc_theme_icon: icon }) })
        end
      end

      # As short as it can read: it runs before the page paints, on every full load.
      def lc_theme_source(choice)
        <<~JS.squish.html_safe
          (function () {
            var root = document.documentElement, data = document.currentScript.dataset, choice = #{ERB::Util.json_escape(choice.to_json)},
              forced = document.head.querySelector('meta[name="#{Theme::FORCED}"]');
            try { choice = choice || localStorage.getItem(data.lcThemeKey) } catch (error) {}
            if (choice !== "light" && choice !== "dark" && choice !== "system") choice = data.lcThemeDefault || "system";
            var theme = forced ? forced.content
              : "lcThemeDarkReader" in data && root.getAttribute("data-darkreader-scheme") === "dark" ? "dark"
              : choice === "system" ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : choice;
            if (root.getAttribute("data-theme") !== theme) root.setAttribute("data-theme", theme);
            if (root.getAttribute("data-lc-theme-choice") !== choice) root.setAttribute("data-lc-theme-choice", choice);
          })();
        JS
      end
  end
end
