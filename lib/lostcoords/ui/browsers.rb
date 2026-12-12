require "useragent"

module Lostcoords
  module Ui
    # The browsers the kit is built for: the first version of each it supports, its floor. An app
    # hands it to Rails as it is:
    #
    #   allow_browser versions: Lostcoords::Ui::BROWSERS
    #
    # Rails reads the user agent with the useragent gem, which names Edge and Samsung Internet
    # Chrome, with the Chromium version, so chrome: covers them. Opera reports its own version:
    # Opera 108 is Chromium 122. Chrome on iOS (CriOS) runs the system WebKit, so it is judged as
    # Safari by its iOS version (IosChrome); Firefox, Edge and the web views of iOS are read as
    # Safari by Rails already. bin/house-rules holds stylesheets to the floor, and the docs and the
    # README print it from here.
    BROWSERS = { safari: 17.5, chrome: 122, firefox: 128, opera: 108, ie: false }.freeze

    # Chrome on iOS is Safari's engine under Chrome's name, and its own version says nothing about the
    # WebKit it runs. Prepended to the useragent gem's Chrome, so `allow_browser versions: BROWSERS`
    # reads a CriOS agent as Safari at the iOS version it names.
    module IosChrome
      IOS_VERSION = /\bOS (\d+)_(\d+)/

      def browser = ios_version ? "Safari" : super

      def version = ios_version ? UserAgent::Version.new(ios_version) : super

      private
        def ios_version
          return unless detect_product("CriOS")

          application&.comment&.filter_map { it[IOS_VERSION, 0] && "#{$1}.#{$2}" }&.first
        end
    end
    UserAgent::Browsers::Chrome.prepend(IosChrome)

    # The floor in words: "Safari 17.5, Chrome 122, Firefox 128".
    def self.browser_floor
      BROWSERS.slice(:safari, :chrome, :firefox).map { |browser, version| "#{browser.to_s.capitalize} #{version}" }.join(", ")
    end
  end
end
