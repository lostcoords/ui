require "test_helper"
require "lostcoords/ui/test/page_assertions"

class PageAssertionsTest < ActiveSupport::TestCase
  include Lostcoords::Ui::Test::PageAssertions

  Request = Struct.new(:url, :redirected_from, :redirected_to)

  class BrowserPage
    attr_reader :listener, :measured

    def context
      type = Data.define(:name).new("chromium")
      browser = Data.define(:browser_type).new(type)
      Data.define(:browser).new(browser)
    end

    def url = "http://local.test/"

    def on(event, callback)
      @listener = callback if event == "requestfinished"
    end

    def off(event, callback)
      @listener = nil if event == "requestfinished" && @listener.equal?(callback)
    end

    def wait_for_load_state(state:)
      raise "unexpected load state" unless state == "networkidle"
    end

    def evaluate(script, arg: nil)
      case script
      when "() => performance.timeOrigin" then 1_000
      when "() => performance.now()" then 600
      else
        @measured = arg
        { "measures" => {}, "problems" => [] }
      end
    end
  end

  test "collects the full redirect chain during navigation and detaches afterwards" do
    page = BrowserPage.new
    first = Request.new("#{page.url}script")
    final = Request.new("https://cdn.test/script", first)
    first.redirected_to = final

    assert_lc_page(playwright: page, resources: { scripts: 100 }, back: false, work: false) do
      page.listener.call(first)
      page.listener.call(final)
    end

    assert_equal [ [ first.url, final.url ] ], page.measured.fetch(:requests)
    assert_equal 1_000, page.measured.fetch(:before)
    assert_equal 600, page.measured.fetch(:cutoff)
    assert_nil page.listener
  end

  test "detaches its listener when navigation raises" do
    page = BrowserPage.new

    assert_raises(IOError) do
      assert_lc_page(playwright: page, resources: {}) { raise IOError, "navigation failed" }
    end
    assert_nil page.listener
  end
end
