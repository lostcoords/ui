# The page sampler from @lostcoords/ui/testing, through the Capybara wrapper's Playwright API.
require "bundler/setup"
require "minitest/autorun"
require "playwright"
require "lostcoords/ui/test/layout_assertions"

class LayoutAssertionsTest < Minitest::Test
  include Lostcoords::Ui::Test::LayoutAssertions

  def test_the_settling_condition_cannot_hide_intermediate_movement
    Playwright.create(playwright_cli_executable_path: File.expand_path("../../../node_modules/.bin/playwright", __dir__)) do |playwright|
      playwright.chromium.launch do |browser|
        page = browser.new_page
        page.set_content('<style>h1 { margin: 0 }</style><div id="space"></div><h1 id="heading">Activity</h1>')
        settle = -> { page.evaluate("() => document.getElementById('space').style.height = '0'") }
        failure = assert_raises(Minitest::Assertion) do
          assert_lc_stable_layout(elements: [ "#heading" ], playwright: page, settle:) do
            page.evaluate(<<~JS)
              () => new Promise((done) => {
                document.getElementById("space").style.height = "24px"
                requestAnimationFrame(() => requestAnimationFrame(done))
              })
            JS
          end
        end
        assert_includes failure.message, "#heading moved up to 24px vertically"
        assert_lc_stable_layout(elements: [ "#heading" ], playwright: page) { page.locator("#heading").text_content }
        page.set_content('<main class="lc-page"><header>Inbox</header></main>')
        assert_lc_shared_layout(playwright: page) do
          page.set_content('<main class="lc-page"><header>Sent<br>messages</header></main>')
        end
        page.set_content('<h1 id="heading" style="margin:0">Inbox</h1>')
        anchors = { "#heading" => %w[left top] }
        assert_lc_shared_layout(anchors:, playwright: page) { page.set_content('<h1 id="heading" style="margin:0">Inbox</h1>') }
        shifted = assert_raises(Minitest::Assertion) do
          assert_lc_shared_layout(anchors:, playwright: page) { page.set_content('<h1 id="heading" style="margin:0 8px">Sent</h1>') }
        end
        assert_includes shifted.message, "#heading left changed by 8px"
        page.set_content('<div id="wide" style="width:150vw;height:3px"></div>')
        overflow = assert_raises(Minitest::Assertion) { assert_lc_screen_layout(playwright: page) }
        assert_includes overflow.message, "#wide"
        page.set_content('<div id="panel" style="overflow:hidden"><input style="outline:2px solid blue"></div>')
        page.keyboard.press("Tab")
        error = assert_raises(Minitest::Assertion) { assert_lc_focus_ring(playwright: page) }
        assert_includes error.message, "#panel at top"
        walk = assert_raises(Minitest::Assertion) { assert_lc_tab_walk(playwright: page) }
        assert_includes walk.message, "#panel at top"
        page.evaluate("() => document.querySelector('#panel').style.padding = '4px'")
        assert_lc_focus_ring(scope: "#panel", playwright: page)
        assert_lc_tab_walk(scope: "#panel", playwright: page)
      end
    end
  end
end
