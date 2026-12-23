require "json"
require "set"
require "lostcoords/ui"

module Lostcoords::Ui
  module Test
    # Work budgets for an app's own pages in its system tests: how much of the page Chromium
    # restyles and lays out, read from its trace. A time depends on the machine and the run; these
    # counts don't. The same checks as lostcoords/ui/test/work_budget.mjs, for Capybara with
    # capybara-playwright-driver (or a playwright-ruby-client page passed as playwright:).
    #
    #   class WorkBudgetTest < ApplicationSystemTestCase
    #     include Lostcoords::Ui::Test::WorkAssertions
    #
    #     test "the group page stays at rest, and filtering forces no layout" do
    #       visit group_path(groups(:trip))
    #       assert_lc_page_work
    #       assert_lc_work(layouts: 0, restyled: 50) do
    #         click_on "Filter"
    #         assert_text "3 expenses"
    #       end
    #     end
    #   end
    #
    # A forced layout is laid at the app's door or the kit's by the script whose read forced it: a
    # stack through /lostcoords/ui/ is the kit's, one through another script of the page the
    # app's (app: takes a Regexp or a proc of the script's URL instead), and Turbo's and Stimulus's
    # own are neither's. A failure names what made the work due: an attribute or inline style a
    # script wrote, a :has() an element matched. The trace is Chromium's, so in another browser
    # each assertion skips the test: keep budgets in tests of their own.
    module WorkAssertions
      CATEGORIES = %w[
        devtools.timeline
        disabled-by-default-devtools.timeline
        disabled-by-default-devtools.timeline.stack
        disabled-by-default-devtools.timeline.invalidationTracking
      ].freeze
      # The kit's modules, as an app's page serves them: /assets/<module>-<digest>.js, from packages/ui/js.
      # An app's own script of another name is not the kit's.
      KIT_MODULES = Engine.root.glob("packages/ui/js/**/*.js").map { it.relative_path_from(Engine.root.join("packages/ui/js")).sub_ext("").to_s }
      KIT = %r{/lostcoords/ui/|/assets/(?:#{KIT_MODULES.map { Regexp.escape(it) }.join("|")})-\h+\.js}
      LIBRARY = %r{(?:\A|/)(?:turbo|stimulus)[\w.-]*\.js(?:[?#]|\z)|/@hotwired/}

      # A restyle or layout: elements it recomputed; forced when a script's read made it happen at
      # once; kit and app when that script's stack passes through the kit or the app; where, its
      # innermost frame; by, the kit's or app's frames that forced it, in words; causes, what made
      # it due.
      Entry = Data.define(:elements, :forced, :kit, :app, :where, :by, :causes)
      Work = Data.define(:restyles, :layouts)

      # An added node restyles at most new_node elements, and the page at rest restyles only what it
      # animates: with nothing animating, in at most at_rest of frames frames. animating: a CSS
      # selector for what a script of the page animates itself (a Lottie, a canvas loop, a
      # requestAnimationFrame that writes styles): its visible elements and what is inside them count
      # as animating, as the page's own CSS animations do.
      def assert_lc_page_work(new_node: 10, at_rest: 5, frames: 30, app: nil, animating: nil, playwright: nil)
        playwright = lc_work_page(playwright)
        lc_work_failure(playwright, lc_page_work_problems(new_node:, at_rest:, frames:, app:, animating:, playwright:))
      end

      # The work the block does: at most layouts forced by the app's or the kit's scripts and, given
      # restyled, no restyle past that many elements. The block should end when what it shows has
      # settled (an assert_text waits for it); the trace runs two frames past it. animating: as in
      # assert_lc_page_work: a restyle may reach that many elements more.
      def assert_lc_work(layouts: 0, restyled: nil, app: nil, animating: nil, playwright: nil, &action)
        playwright = lc_work_page(playwright)
        animated = lc_animating_elements(playwright, animating)
        work = lc_trace_work(app:, playwright:) do
          action.call
          lc_wait_for_frames(playwright, 2)
        end
        problems = []
        forced = work.layouts.select { |entry| entry.forced && (entry.kit || entry.app) }
        if forced.size > layouts
          problems << "forced #{forced.size} layout#{"s" unless forced.one?}, over the budget of #{layouts}:" +
            forced.map { |entry| "\n  - #{entry.by} read the layout#{WorkPage.because(entry.causes, lead: " after ")}" }.join
        end
        if restyled && (largest = work.restyles.max_by(&:elements)) && largest.elements > restyled + animated
          problems << "the largest restyle reached #{largest.elements} elements, over the budget of #{restyled}#{" and the #{animated} animating" if animated.positive?}" \
            "#{largest.forced ? ", forced by #{largest.by}" : ", in a frame"}#{WorkPage.because(largest.causes)}"
        end
        lc_work_failure(playwright, problems)
        work
      end

      # The restyles and layouts on the page's main thread while the block runs.
      def lc_trace_work(app: nil, playwright: nil, boundaries: nil)
        playwright = lc_work_page(playwright)
        browser = playwright.context.browser
        browser.start_tracing(page: playwright, categories: CATEGORIES)
        trace = nil
        begin
          yield
        ensure
          trace = browser.stop_tracing
        end
        WorkPage.read(JSON.parse(trace), url: playwright.url, app:, boundaries:)
      end

      private
        def lc_work_page(playwright)
          playwright ||= page.driver.with_playwright_page(&:itself)
          skip "Chromium's trace counts the work" unless playwright.context.browser.browser_type.name == "chromium"
          playwright
        end

        # assert_lc_page_work's findings, one line each.
        def lc_page_work_problems(playwright:, new_node: 10, at_rest: 5, frames: 30, app: nil, animating: nil)
          problems = []
          playwright.evaluate(<<~JS)
            () => import("lostcoords/ui").then((ui) => ui.started?.(), () => {})
          JS
          lc_wait_for_frames(playwright, 10)
          playwright.evaluate(WorkPage::HOLD_ANIMATIONS)
          lc_wait_for_frames(playwright, 2)
          begin
            WorkPage::PROBES.each do |name, probe|
              own = 0
              work = lc_trace_work(app:, playwright:) { own = playwright.evaluate(probe) || 0 }
              largest = work.restyles.select(&:forced).max_by(&:elements)
              if largest && largest.elements - own > new_node
                problems << "#{name} restyled #{largest.elements - own} elements#{" past its own #{own}" if own.positive?}, " \
                  "over the budget of #{new_node}#{WorkPage.because(largest.causes)}"
              end
            end
          ensure
            playwright.evaluate(WorkPage::PLAY_ANIMATIONS)
          end
          lc_wait_for_frames(playwright, 2)

          animated = playwright.evaluate(WorkPage::ANIMATED) + lc_animating_elements(playwright, animating)
          boundaries = []
          work = lc_trace_work(app:, playwright:, boundaries:) { playwright.evaluate(WorkPage::SAMPLE, arg: frames) }
          raise "Incomplete page work sample" unless boundaries.size == frames + 1
          busy = boundaries.each_cons(2).map do |first, last|
            work.restyles[first...last].select { |entry| entry.elements > animated }
          end.reject(&:empty?)
          allowed = animated.positive? ? 0 : at_rest
          if busy.size > allowed
            entries = busy.flatten
            problems << "the page at rest restyled in #{busy.size} of #{frames} frames, over the budget of #{allowed}" \
              "#{" with #{animated} elements animating" if animated.positive?}, up to #{entries.map(&:elements).max} elements at once" \
              "#{WorkPage.because(entries.flat_map { |entry| entry.forced ? [ "forced by #{entry.by}" ] : entry.causes })}"
          end
          problems
        end

        # The elements a selector names that are on screen, and everything inside them.
        def lc_animating_elements(playwright, selector)
          selector ? playwright.evaluate(WorkPage::ANIMATING, arg: selector) : 0
        end

        def lc_wait_for_frames(playwright, count) = playwright.evaluate(WorkPage::FRAMES, arg: count)

        def lc_work_failure(playwright, problems)
          assert problems.empty?, "Over the work budget on #{playwright.url}:\n#{problems.map { "- #{it}" }.join("\n")}"
        end
    end

    # The page side of WorkAssertions, and its reading of Chromium's trace.
    module WorkPage
      KIT = WorkAssertions::KIT
      LIBRARY = WorkAssertions::LIBRARY
      MOVED = /\ANode was (?:inserted into|removed from) tree\z|\A(?:Added to|Removed from) layout\z/

      # Each adds its node to the page's <main> (or <body>), reads a style from it (the restyle
      # that counts) and takes it away again. One that changes a node already on the page returns
      # the elements that node holds, itself among them, which its restyle reaches by right: only
      # what it reaches past them counts.
      PROBES = {
        "an empty div in main" => <<~JS,
          () => {
            const node = document.createElement("div")
            ;(document.querySelector("main") ?? document.body).append(node)
            getComputedStyle(node).color
            node.remove()
          }
        JS
        "a list item with classes in main" => <<~JS,
          () => {
            const node = document.createElement("div")
            node.className = "probe-item flex gap-2"
            node.textContent = "Probe"
            ;(document.querySelector("main") ?? document.body).append(node)
            getComputedStyle(node).color
            node.remove()
          }
        JS
        "an element in main hidden and shown" => <<~JS,
          () => {
            const node = document.querySelector("main > *") ?? document.body.firstElementChild
            if (!node) return
            node.hidden = !node.hidden
            getComputedStyle(node).color
            node.hidden = !node.hidden
            getComputedStyle(node).color
            return node.getElementsByTagName("*").length + 1
          }
        JS
        "an empty div at the end of the body" => <<~JS,
          () => {
            const node = document.createElement("div")
            document.body.append(node)
            getComputedStyle(node).color
            node.remove()
          }
        JS
        "a current link and an open button in main" => <<~JS
          () => {
            const node = document.createElement("div")
            node.innerHTML = '<a href="#probe" data-slot="nav-list-link" aria-current="page">Probe</a><button type="button" data-slot="button" aria-expanded="true">Probe</button>'
            ;(document.querySelector("main") ?? document.body).append(node)
            getComputedStyle(node.lastChild).color
            node.remove()
          }
        JS
      }.freeze

      RUNNING = <<~JS.freeze
        document.getAnimations()
          .filter((animation) => animation.playState === "running")
          .filter((animation) => !(window.ScrollTimeline && animation.timeline instanceof ScrollTimeline))
      JS
      HOLD_ANIMATIONS = "() => { window.lcWorkHeld = #{RUNNING}; for (const animation of window.lcWorkHeld) animation.pause() }".freeze
      PLAY_ANIMATIONS = "() => { for (const animation of window.lcWorkHeld) animation.play() }".freeze
      ANIMATED = "() => new Set(#{RUNNING}.map((animation) => animation.effect.target).filter((target) => target?.checkVisibility())).size".freeze
      ANIMATING = <<~JS.freeze
        (selector) => new Set(
          [...document.querySelectorAll(selector)]
            .filter((element) => element.checkVisibility())
            .flatMap((element) => [element, ...element.getElementsByTagName("*")])
        ).size
      JS
      SAMPLE = File.read(File.expand_path("work_budget.mjs", __dir__))[/^function sampleFrames\(.*?^\}$/m].freeze
      FRAMES = <<~JS.freeze
        (count) => new Promise((done) => {
          let left = count
          const tick = () => (--left ? requestAnimationFrame(tick) : done())
          requestAnimationFrame(tick)
        })
      JS

      extend self

      def read(trace, url:, app: nil, boundaries: nil)
        events = trace.fetch("traceEvents")
        frames = events.find { it["name"] == "TracingStartedInBrowser" }.dig("args", "data", "frames")
        pid = frames.find { it["url"] == url }&.fetch("processId")
        thread = events.find { it["ph"] == "M" && it["name"] == "thread_name" && it.dig("args", "name") == "CrRendererMain" && (pid.nil? || it["pid"] == pid) }
        mine = events.select { it["pid"] == thread["pid"] && it["tid"] == thread["tid"] }.sort_by { it["ts"] }
        app_script = app_script(app)
        owner = ->(script) { if KIT.match?(script) then "kit" elsif app_script.(script) then "app" end }

        restyles = []
        layouts = []
        # What made the next restyle and layout due. A layout that a style change made due owes
        # it to what made that restyle due: the write, not the read that forced it.
        due = { restyle: [], layout: [] }
        restyled_since_layout = []
        open = []
        render_start = nil
        mine.each do |event|
          data = event.dig("args", "data")
          case event["name"]
          when "AnimationFrame::Render" then render_start = event["ph"] == "b" ? restyles.size : nil
          when "TimeStamp"
            boundaries << render_start if boundaries && render_start && data&.fetch("message", nil) == "lc-work-frame"
          when "StyleRecalcInvalidationTracking" then due[:restyle] << cause(data, owner)
          when "LayoutInvalidationTracking" then due[:layout] << cause(data, owner) unless data["reason"] == "Style changed"
          end
          next unless %w[UpdateLayoutTree Layout].include?(event["name"])

          kind = event["name"] == "Layout" ? :layout : :restyle
          if event["ph"] == "E"
            if (begun = open.rindex { it[:name] == event["name"] })
              entry = open.delete_at(begun)[:entry]
              entry[:elements] = event.dig("args", "elementCount") || 0 if entry[:elements].zero?
            end
            next
          end
          stack = event.dig("args", "beginData", "stackTrace") || []
          entry = {
            elements: event.dig("args", "elementCount") || 0,
            forced: stack.any?,
            kit: stack.any? { KIT.match?(it["url"]) },
            app: stack.any? { app_script.(it["url"]) },
            where: stack.first && frame(stack.first),
            by: by(stack, owner),
            causes: ordered(kind == :layout ? due[:layout] + restyled_since_layout : due[:restyle])
          }
          if kind == :layout
            restyled_since_layout = []
          else
            restyled_since_layout.concat(due[:restyle])
          end
          due[kind] = []
          open << { name: event["name"], entry: } if event["ph"] == "B"
          (kind == :layout ? layouts : restyles) << entry
        end
        to_entries = ->(entries) { entries.map { WorkAssertions::Entry.new(**it) } }
        WorkAssertions::Work.new(restyles: to_entries.(restyles), layouts: to_entries.(layouts))
      end

      # What made the work due, the first few: ": <main id='main'>: Affected by :has(); …".
      def because(causes, lead: ": ")
        unique = causes.uniq
        return "" if unique.empty?

        "#{lead}#{unique.first(3).join("; ")}#{"; and #{unique.size - 3} more" if unique.size > 3}"
      end

      private
        # Any script of the page but the kit's, Turbo and Stimulus, unless app says. An inline
        # <script> is the page's address.
        def app_script(app)
          case app
          when nil then ->(script) { script.to_s.match?(/\Ahttps?:/) && !KIT.match?(script) && !LIBRARY.match?(script) }
          when Regexp then ->(script) { app.match?(script.to_s) }
          else app
          end
        end

        def frame(frame) = "#{frame["functionName"].to_s.empty? ? "(anonymous)" : frame["functionName"]} (#{short_url(frame["url"])}:#{frame["lineNumber"]})"

        # The kit's and the app's frames, innermost first: "the kit's place (…), called from the app's open (…)".
        def by(stack, owner)
          owned = stack.filter_map { |frame| (who = owner.(frame["url"])) && [ who, frame ] }.chunk_while { |a, b| a.first == b.first }.map(&:first)
          return stack.first && "a script's #{frame(stack.first)}" if owned.empty?

          owned.map { |who, frame| "the #{who}'s #{frame(frame)}" }.join(", called from ")
        end

        def cause(data, owner)
          writer = by((data["stackTrace"] || []).select { owner.(it["url"]) }, owner)
          { node: "#{element(data["nodeName"])}#{" and everything in it" if data["subtree"]}", reason: data["reason"], writer: }
        end

        # One line for each reason and script, the nodes it reached counted: what a script of the
        # app or the kit wrote first, then the rest (a hover, a scroll timeline), and a node's own
        # arrival or departure last.
        def ordered(causes)
          causes.group_by { [ it[:reason], it[:writer] ] }
            .sort_by.with_index { |((reason, writer), _), index| [ MOVED.match?(reason) ? 2 : writer ? 0 : 1, index ] }
            .map do |(reason, writer), group|
              nodes = group.map { it[:node] }.uniq
              "#{nodes.first}#{" and #{nodes.size - 1} more" if nodes.size > 1}: #{reason}#{", by #{writer}" if writer}"
            end
        end

        def short_url(url)
          return "the test" if url.to_s.empty?

          url.sub(%r{\A[a-z]+://[^/]+}i, "").delete_prefix("/assets/").sub(/-[0-9a-f]{7,}(\.m?js)/, '\1')
        end

        def element(node_name)
          tag, *rest = node_name.to_s.split(" ")
          "<#{tag.to_s.downcase}#{" #{rest.join(" ")}" unless rest.empty?}>"
        end
    end
  end
end
