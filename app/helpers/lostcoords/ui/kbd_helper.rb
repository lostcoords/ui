module Lostcoords::Ui
  module Kbd
    extend Component
    component classes: %w[lc-kbd], slots: %w[kbd kbd-apple kbd-key kbd-other], attributes: %w[data-lc-platform]
    element :kbd
    argument :keys, "A key or a combination joined by +, such as \"mod+k\", \"shift+enter\" or \"esc\"; mod is ⌘ on Apple platforms and Ctrl elsewhere"

    # A key whose name differs by platform: elsewhere, on Apple platforms, and the name a screen
    # reader says for the Apple symbol.
    PLATFORM_KEYS = {
      "mod" => [ "Ctrl", "⌘", "command" ],
      "ctrl" => [ "Ctrl", "⌃", "control" ],
      "alt" => [ "Alt", "⌥", "option" ],
      "option" => [ "Alt", "⌥", "option" ],
      "shift" => [ "Shift", "⇧", "shift" ],
      "meta" => [ "Meta", "⌘", "command" ]
    }.freeze
    # A key drawn as a symbol on every platform, and the name a screen reader says for it.
    SYMBOL_KEYS = { "up" => [ "↑", "up" ], "down" => [ "↓", "down" ], "left" => [ "←", "left" ], "right" => [ "→", "right" ] }.freeze
    NAMED_KEYS = { "esc" => "Esc", "escape" => "Esc", "enter" => "Enter", "return" => "Enter", "tab" => "Tab", "space" => "Space",
      "backspace" => "Backspace", "delete" => "Delete", "home" => "Home", "end" => "End", "pageup" => "Page Up", "pagedown" => "Page Down" }.freeze
  end

  module KbdHelper
    # A key or a key combination, each key a keycap inside one <kbd>. Modifiers read as the reader's
    # platform names them, ⌘ K on a Mac or an iPhone and Ctrl K elsewhere: the server renders both,
    # and `import "lostcoords/ui"` marks the page html[data-lc-platform="apple"] on Apple platforms,
    # which shows the Apple one. Without the import it reads Ctrl K.
    def lc_kbd(keys, **options)
      Kbd.parse(options) => [ _, attributes ]
      lc_label!(keys, :keys)
      caps = keys.to_s.split(/\+(?!\z)/).map { |key| lc_kbd_key(key.strip) }
      tag.kbd(safe_join(caps), **lc_attributes({ class: "lc-kbd", data: { slot: "kbd" } }, attributes))
    end

    private
      def lc_kbd_key(key)
        name = key.downcase
        content = if (other, apple, spoken = Kbd::PLATFORM_KEYS[name])
          safe_join([
            tag.span(other, data: { slot: "kbd-other" }),
            tag.span(lc_kbd_symbol(apple, lc_t("lostcoords.ui.kbd.#{spoken}")), data: { slot: "kbd-apple" })
          ])
        elsif (symbol, spoken = Kbd::SYMBOL_KEYS[name])
          lc_kbd_symbol(symbol, lc_t("lostcoords.ui.kbd.#{spoken}"))
        else
          Kbd::NAMED_KEYS.fetch(name) { key.length == 1 ? key.upcase : key }
        end
        tag.kbd(content, data: { slot: "kbd-key" })
      end

      # A symbol a screen reader may skip or misread says its name instead.
      def lc_kbd_symbol(symbol, name)
        safe_join([ tag.span(symbol, aria: { hidden: true }), tag.span(name, class: "lc-sr-only") ])
      end
  end
end
