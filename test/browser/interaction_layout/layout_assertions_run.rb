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
      end
    end
  end
end
