require "bundler/setup"
require "json"
require "minitest"
require "playwright"
require "lostcoords/ui/test/page_assertions"

class ResourceBudgetProbe
  include Minitest::Assertions
  include Lostcoords::Ui::Test::PageAssertions

  attr_accessor :assertions

  def initialize
    self.assertions = 0
  end
end

cli = File.expand_path("../../../node_modules/.bin/playwright", __dir__)
Playwright.create(playwright_cli_executable_path: cli) do |playwright|
  browser = playwright.chromium.launch
  page = browser.new_page
  probe = ResourceBudgetProbe.new
  measures = probe.assert_lc_page(playwright: page, resources: {}, back: false, work: false, cls: false, long_tasks: false) do
    page.goto(ARGV.fetch(0))
  end
  puts JSON.generate(measures.fetch("resources"))
  browser.close
end
