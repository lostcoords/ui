module Lostcoords
  module Ui
    # The browsers the kit is built for: the first version of each it supports, its floor. An app
    # hands it to Rails as it is:
    #
    #   allow_browser versions: Lostcoords::Ui::BROWSERS
    #
    # Rails reads the user agent with the useragent gem, which names Edge and Samsung Internet
    # Chrome, with the Chromium version, so chrome: covers them. Opera reports its own version:
    # Opera 108 is Chromium 122. bin/house-rules holds stylesheets to the floor, and the docs and
    # the README print it from here.
    BROWSERS = { safari: 17.5, chrome: 122, firefox: 128, opera: 108, ie: false }.freeze

    # The floor in words: "Safari 17.5, Chrome 122, Firefox 128".
    def self.browser_floor
      BROWSERS.slice(:safari, :chrome, :firefox).map { |browser, version| "#{browser.to_s.capitalize} #{version}" }.join(", ")
    end
  end
end
