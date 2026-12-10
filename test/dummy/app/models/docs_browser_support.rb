# The browser support guide: the browsers the kit is built for (its floor, which bin/house-rules
# enforces), and each feature above the floor the kit uses, with what a person sees where it is
# missing.
#
# guards: are the checks the kit's code makes before it uses the feature: an @supports condition,
# a `browser-compat: enhancement` declaration, a house rule's name for a feature it found in a
# stylesheet, or a script's test (CSS.supports, `"x" in y`, typeof). uses: is what the code writes
# where it uses a feature without a check. A test reads the code for both, so a new guard fails
# until its feature is here, and a feature the code no longer uses fails until it goes.
module DocsBrowserSupport
  FLOOR = { "Safari" => "17.5", "Chrome" => "122", "Firefox" => "121" }.freeze

  # since: the first version of each browser that has it, from MDN's browser-compat-data.
  Feature = Data.define(:id, :name, :since, :without, :guards, :uses) do
    def initialize(id:, name:, since:, without:, guards: [], uses: []) = super
  end

  FEATURES = [
    Feature.new(id: "popover", name: "Popover API", since: "Chrome 114, Safari 17, Firefox 125",
      uses: [ "showPopover(" ],
      without: "Firefox before 125 has no popovers, and menus, popovers, tooltips and combobox lists open as popovers, so in Firefox 121 to 124 they don't open."),
    Feature.new(id: "starting-style", name: "@starting-style", since: "Chrome 117, Safari 17.5, Firefox 129",
      uses: [ "@starting-style" ],
      without: "Firefox 121 to 128 show dialogs, sheets, popovers, tooltips, toasts, the dock and a table's selection bar at once, without their entry animation. They still leave with their exit."),
    Feature.new(id: "property", name: "@property", since: "Chrome 85, Safari 16.4, Firefox 128",
      uses: [ "@property" ],
      without: "Firefox 121 to 127 let the kit's registered custom properties inherit, so an element with an lc-hairline-* utility inside another one also draws the outer element's edges."),
    Feature.new(id: "exit-transitions", name: "Transitions of overlay", since: "Chrome 117",
      guards: [ "overlay: auto" ],
      without: "A dialog, sheet, menu, popover or tooltip that closes would leave the top layer, and the screen, before its exit played. The kit keeps it open in its closed pose (data-closing) until the exit ends, so it leaves the same way in every browser."),
    Feature.new(id: "details-content", name: "::details-content", since: "Chrome 131, Safari 18.4, Firefox 143",
      uses: [ "::details-content" ],
      without: "A collapsible's content doesn't fade or slide in as it opens. The collapsible still eases open and shut: the kit animates its height from a script."),
    Feature.new(id: "interpolate-size", name: "interpolate-size", since: "Chrome 129",
      guards: [ "interpolate-size: allow-keywords", "interpolate-size" ],
      without: "Nothing you can see: a collapsible eases to its content's height in CSS where it can, and elsewhere the kit eases it between heights it measures."),
    Feature.new(id: "details-name", name: "<details name>", since: "Chrome 120, Safari 17.2, Firefox 130",
      guards: [ "name in HTMLDetailsElement.prototype", "HTMLDetailsElement" ],
      without: "Nothing you can see: in Firefox 121 to 129 the kit closes the other collapsibles of a group: itself, so an accordion works the same."),
    Feature.new(id: "anchor-positioning", name: "Anchor positioning", since: "Chrome 125 (anchor-scope 131), Safari 26, Firefox 147",
      guards: [ "anchor-name: --a", "anchor-scope: all", "top: anchor(--a bottom)", "anchor-name", "position-anchor", "anchor()" ],
      without: "A menu, popover, tooltip, combobox list or emoji picker is placed beside its trigger by a script as it opens, and the page holds still while it is open. The indicator of a nav list's current link, of a segmented toggle group's choice and of the selected tab doesn't slide: the item draws its own mark."),
    Feature.new(id: "scroll-driven-animations", name: "Scroll-driven animations", since: "Chrome 115, Safari 26, Firefox 159",
      guards: [ "animation-timeline: scroll()", "animation-timeline: scroll(self inline)", "animation-timeline", "window.ScrollTimeline" ],
      without: "lc_app_header shows its glass from the top of the page, rather than fading it in once the page has scrolled. A nav list that scrolls sideways, and lc-scroll-fade-x, don't fade at their edges. Where anchor positioning works, an open menu or popover scrolls over the sticky header and the dock rather than passing under them."),
    Feature.new(id: "field-sizing", name: "field-sizing", since: "Chrome 123, Safari 26.2, Firefox 152",
      guards: [ "field-sizing: content", "field-sizing" ],
      without: "lc_textarea(autogrow: true) keeps its height and can be resized by hand. A date or time in an lc_list_field is as wide as the browser makes the field."),
    Feature.new(id: "content-visibility", name: "content-visibility: auto", since: "Chrome 85, Safari 26, Firefox 125",
      guards: [ "content-visibility: auto" ],
      without: "The emoji picker styles and lays out its whole catalog as it opens, rather than the emoji near the screen, so it opens more slowly on a phone."),
    Feature.new(id: "view-transitions", name: "View transitions", since: "Chrome 111, Safari 18, Firefox 144",
      guards: [ "document.startViewTransition" ],
      without: "With lc_view_transition_meta_tag, a Turbo visit swaps the page at once, without the cross-fade, and elements named with transition_name: don't move to their place on the new page."),
    Feature.new(id: "close-watcher", name: "CloseWatcher", since: "Chrome 126, Firefox 149; Safari 27.3, in beta in December 2026",
      guards: [ "CloseWatcher in window" ],
      without: "Android's Back button or gesture leaves the page rather than closing an open menu or popover. Escape and a press outside still close it, and a dialog closes on Back in every browser."),
    Feature.new(id: "web-share", name: "Web Share", since: "Safari 12.1, Chrome 128 (on Android, 61); not Firefox",
      guards: [ "navigator.share" ],
      without: "lc_copy_button(share:) copies the link, as a copy button does, rather than opening the share sheet."),
    Feature.new(id: "corner-shape", name: "corner-shape", since: "Chrome 139; Safari 27.3, in beta in December 2026",
      guards: [ "corner-shape: squircle" ],
      without: "Cards, alerts, badges, square buttons and the kit's other surfaces have round corners rather than squircles."),
    Feature.new(id: "auto-phrase", name: "word-break: auto-phrase", since: "Chrome 119",
      guards: [ "word-break: auto-phrase" ],
      without: "A Japanese heading wraps between any two characters, as Japanese text usually does, rather than between phrases."),
    Feature.new(id: "round", name: "round()", since: "Chrome 125, Safari 15.4, Firefox 118",
      guards: [ "inline-size: round(nearest, 1rem, 1rem)" ],
      without: "Chrome 122 to 124 can draw an avatar's ring (ring: true) a fraction of a pixel thinner or thicker than other browsers do.")
  ].freeze
end
