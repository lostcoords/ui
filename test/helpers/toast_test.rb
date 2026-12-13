require "test_helper"

module Lostcoords::Ui
  class ToastTest < HelperTest
    test "toast regions place themselves per breakpoint" do
      region = fragment(view.lc_toast_region).at_css("[data-slot=toast-region]")
      assert_equal "bottom-end", region["data-placement"]
      assert_nil region["data-mobile-placement"]

      region = fragment(view.lc_toast_region(placement: :bottom_center, mobile_placement: "top_center")).at_css("[data-slot=toast-region]")
      assert_equal "bottom-center", region["data-placement"]
      assert_equal "top-center", region["data-mobile-placement"]
      assert_raises(ArgumentError) { view.lc_toast_region(placement: :middle) }
      assert_raises(ArgumentError) { view.lc_toast_region(variant: :solid) }
      attributes = ->(**options) { fragment(view.lc_toast_region(**options)).at_css("[data-slot=toast-region]").attributes.transform_values(&:value) }
      assert_nil attributes.()["data-variant"], "glass is the default and marks nothing"
      assert_nil attributes.()["data-stack"]
      assert_equal "inverted", attributes.(variant: :inverted)["data-variant"]
      assert_equal "", attributes.(stack: true)["data-stack"]
      assert_raises(ArgumentError) { view.lc_toast_region(mobile_placement: :left) }
    end

    test "toast regions hold toasts as a manual popover with no live role of their own" do
      html = render('<%= lc_toast_region id: "toasts" do %><%= lc_toast "Saved", timeout: 0 %><% end %>')
      region = html.at_css("#toasts.lc-toast-region")
      assert_equal %w[lc-toast-region toast-region manual], [ region["data-controller"], region["data-slot"], region["popover"] ]
      assert_equal "Saved", region.at_css("> [data-slot=toast] [data-slot=toast-message]").text
      assert_equal [ nil, nil ], [ region["role"], region["aria-live"] ], "lc-toast-region announces through its own live nodes"
      assert_nil render('<%= lc_toast "Failed", tone: :destructive %>').at_css("[data-slot=toast]")["role"]
    end

    test "a toast stays by its length, and a destructive one until it is closed" do
      toast = ->(*arguments, **options) { fragment(view.lc_toast(*arguments, **options)).at_css("[data-slot=toast]") }
      timeout = ->(*arguments, **options) { toast.(*arguments, **options)["data-lc-toast-timeout"].to_i }

      assert_equal 5000, timeout.("Saved")
      assert_equal 2000 + 70 * 60, timeout.("x" * 60)
      assert_equal 10_000, timeout.("x" * 400)
      assert_equal 0, timeout.("Could not save", tone: :destructive)
      assert_equal 6000, timeout.("Could not save", tone: :destructive, timeout: 6000)
      assert_equal %w[lc-toast lc-toast--destructive lc-glass], toast.("Failed", tone: :destructive)["class"].split
      assert_equal %w[lc-toast lc-toast--default lc-glass], toast.("Saved")["class"].split, "a toast rests at the default tone"
      assert_equal [ nil, "true" ], toast.("Saved").then { |element| [ element["data-action"], element["data-turbo-temporary"] ] }, "its events are the controller's, not the helper's"
    end

    test "a toast that stays has a close button, and any toast can have one" do
      close = ->(*arguments, **options) { fragment(view.lc_toast(*arguments, **options)).at_css("button[data-slot=toast-close]") }

      assert_nil close.("Saved")
      assert_equal "Dismiss", close.("Saved", dismissible: true)["aria-label"]
      assert_equal "Dismiss", close.("Saved", timeout: 0)["aria-label"]
      assert close.("Failed", tone: :destructive)
      assert_equal "閉じる", I18n.with_locale(:ja) { close.("Failed", tone: :destructive)["aria-label"] }
      assert_raises(ArgumentError) { view.lc_toast("Saved", timeout: 0, dismissible: false) }
    end

    test "a block is the message, and toast.action puts a control after it" do
      toast = render('<%= lc_toast("Expense deleted.") do |toast| %><% toast.action do %><button>Undo</button><% end %><% end %>').at_css("[data-slot=toast]")
      assert_equal "Expense deleted.", toast.at_css("[data-slot=toast-message]").text
      assert_equal "Undo", toast.at_css("[data-slot=toast-message] + [data-slot=toast-action] button").text

      rich = render("<%= lc_toast do %>Saved <b>twice</b><% end %>").at_css("[data-slot=toast-message]")
      assert_equal "Saved twice", rich.text
      assert_raises(ArgumentError) { view.lc_toast }
    end

    test "undo: puts an Undo button after the message that posts to the path through Turbo" do
      toast = fragment(view.lc_toast("Expense deleted.", undo: "/expenses/42/restoration")).at_css("[data-slot=toast]")
      form = toast.at_css("[data-slot=toast-message] + [data-slot=toast-action] > form[data-slot=toast-undo]")

      assert_equal [ "/expenses/42/restoration", "post" ], [ form["action"], form["method"] ]
      assert_nil form["data-turbo"], "Turbo submits it"
      assert_equal "Undo", form.at_css("button[type=submit]").text
      assert_nil form.at_css("input[name=_method]")

      form = fragment(view.lc_toast("Expense deleted.", undo: "/expenses/42", undo_method: :delete)).at_css("form[data-slot=toast-undo]")
      assert_equal "delete", form.at_css("input[name=_method]")["value"]
      assert_equal "取り消す", I18n.with_locale(:ja) { fragment(view.lc_toast("削除しました", undo: "/x")).at_css("[data-slot=toast-undo] button").text }
      assert_equal "Undo is available.", fragment(view.lc_toast("Expense deleted.", undo: "/x")).at_css("[data-slot=toast]")["data-lc-toast-hint"]
      assert_equal "取り消せます。", I18n.with_locale(:ja) { fragment(view.lc_toast("削除しました", undo: "/x")).at_css("[data-slot=toast]")["data-lc-toast-hint"] }
      assert_equal "Se puede deshacer.", I18n.with_locale(:es) { fragment(view.lc_toast("Eliminado", undo: "/x")).at_css("[data-slot=toast]")["data-lc-toast-hint"] }
      assert_nil fragment(view.lc_toast("Saved")).at_css("[data-slot=toast]")["data-lc-toast-hint"]
      assert_raises(ArgumentError) { view.lc_toast("Deleted", undo: "/x", undo_method: :get) }
    end

    test "undo_params: sends parameters with the undo, a list as name[] fields" do
      form = fragment(view.lc_toast("3 cards archived.", undo: "/cards/bulk", undo_method: :patch, undo_params: { ids: [ 3, 4, 5 ], lifecycle: "active" })).at_css("form[data-slot=toast-undo]")

      assert_equal %w[3 4 5], form.css("input[type=hidden][name='ids[]']").map { it["value"] }
      assert_equal "active", form.at_css("input[type=hidden][name=lifecycle]")["value"]
      assert_equal "patch", form.at_css("input[name=_method]")["value"]
      assert_raises(ArgumentError) { view.lc_toast("Archived", undo_params: { ids: [ 3 ] }) }
    end

    test "an undo toast stays 10 seconds and closes by its buttons, not a stray press" do
      toast = fragment(view.lc_toast("Expense deleted.", undo: "/expenses/42/restoration")).at_css("[data-slot=toast]")

      assert_equal "10000", toast["data-lc-toast-timeout"]
      assert_nil toast["data-action"]
      assert_nil toast.at_css("button[data-slot=toast-close]")["data-action"]
      assert_equal "toast-undo", toast.at_css("form")["data-slot"], "the undo form is what closes the toast as it submits"
      assert_equal "4000", fragment(view.lc_toast("Deleted", undo: "/x", timeout: 4000)).at_css("[data-slot=toast]")["data-lc-toast-timeout"]
      assert_nil fragment(view.lc_toast("Deleted", undo: "/x", dismissible: false)).at_css("[data-slot=toast-close]")
      error = assert_raises(ActionView::Template::Error) { render(%(<%= lc_toast("Deleted", undo: "/x") { |toast| toast.action { "Again" } } %>)) }
      assert_match "a toast has one action", error.message
    end

    test "turbo_stream.lc_announce has the page read a message out" do
      stream = fragment(view.turbo_stream.lc_announce("Expense <b>added</b>")).at_css("turbo-stream")

      assert_equal [ "lc_announce", "polite" ], [ stream["action"], stream["politeness"] ]
      assert_equal "Expense <b>added</b>", stream.at_css("template").inner_html.then { |html| CGI.unescapeHTML(html) }
      assert_nil stream["target"]
      assert_equal "assertive", fragment(view.turbo_stream.lc_announce("Failed", politeness: :assertive)).at_css("turbo-stream")["politeness"]
      assert_raises(ArgumentError) { view.turbo_stream.lc_announce("Failed", politeness: :off) }
      assert_raises(ArgumentError) { view.turbo_stream.lc_announce(" ") }
    end

    test "toasts reject a negative timeout and an unknown tone" do
      assert_raises(ArgumentError) { view.lc_toast("Saved", timeout: -1) }
      assert_raises(ArgumentError) { view.lc_toast("Saved", tone: :missing) }
    end

    test "toasts take every feedback tone" do
      Alert.values(:tone).each do |tone|
        assert view.lc_toast("Feedback", tone: tone).present?
      end
    end

    test "every region holds a base toast for each tone, which the lc:toast event copies" do
      region = fragment(view.lc_toast_region).at_css("[data-slot=toast-region]")
      template = region.at_css("template[data-lc-toast-bases]")
      bases = Nokogiri::HTML5.fragment(template.inner_html).css("[data-slot=toast]")

      assert_equal Alert.values(:tone).map(&:to_s), bases.map { it["data-lc-toast-base"] }
      assert_equal "2000 70 5000 10000", template["data-lc-toast-reading"], "the script reads the time to read a message from the helper's"
      assert bases.all? { it.at_css("[data-slot=toast-close]") && it["data-lc-toast-timeout"] == "0" }
      assert_nil bases.first.at_css("[data-slot=toast-action]"), "Retry and the request lines come with requests: true"
      assert_nil template["data-lc-request-toasts"], "a region reports requests only when asked"
    end

    test "requests: true puts the request toasts in a template inside the region" do
      region = fragment(view.lc_toast_region(requests: true)).at_css("[data-slot=toast-region]")
      template = region.at_css("template[data-lc-request-toasts]")
      content = Nokogiri::HTML5.fragment(template.inner_html)
      toasts = content.css("[data-slot=toast]").select { it.at_css("[data-lc-request-toast]") }
      kinds = content.css("[data-lc-request-toast]")

      assert_equal %w[lc-toast--warning lc-toast--destructive], toasts.map { it["class"][/lc-toast--(destructive|warning)/] }, "one toast for each tone"
      assert_equal [ %w[network timeout session unavailable throttled_wait throttled too_large offline reverted], %w[server] ], toasts.map { |toast| toast.css("[data-slot=toast-message] [data-lc-request-toast]").map { it["data-lc-request-toast"] } }, "each kind's line is in its tone's message"
      by_kind = kinds.to_h { [ it["data-lc-request-toast"], it ] }
      assert_equal %w[0] * 7, by_kind.values_at("server", "network", "timeout", "session", "unavailable", "throttled_wait", "offline").map { it["data-lc-toast-timeout"] }, "a toast with Retry, or about being offline, stays"
      assert_not_equal "0", by_kind["throttled"]["data-lc-toast-timeout"], "a 429's toast is read and goes"
      assert_equal "Something went wrong on the server.", by_kind["server"].text
      assert_equal "Too many attempts. Wait a moment, then try again.", by_kind["throttled"].text
      assert_includes by_kind["throttled_wait"].text, "{time}", "the wait is told by the script"
      assert_equal "Reload", by_kind["session"]["data-lc-request-action"]
      assert_includes by_kind["session"]["data-lc-request-draft"], "comes back"
      assert_equal "You can try again now.", template["data-lc-request-ready"]
      assert_equal [ "Retry", "Retry" ], toasts.map { it.at_css("[data-slot=toast-action] [data-lc-request-retry]").text.strip }
      assert_equal %w[network timeout session unavailable throttled_wait server], kinds.select { it.has_attribute?("data-lc-request-retriable") }.map { it["data-lc-request-toast"] }
      assert_equal 2, toasts.sum { it.css("[data-slot=alert-icon]").size }, "the icons aren't repeated for each kind"
    end

    test "after_refresh holds the toast in a template, permanent under an id, for the page refresh it waits for" do
      html = render('<%= lc_toast "Saved", after_refresh: true %>')
      template = html.at_css("template[data-lc-toast-hold]")
      toast = Nokogiri::HTML.fragment(template.inner_html).at_css("[data-slot=toast]")
      assert_match(/\Alc-toast-\w{8}\z/, toast["id"])
      assert_equal "true", toast["data-turbo-permanent"]
      assert_equal "true", toast["hx-preserve"]

      assert_equal "mine", Nokogiri::HTML.fragment(Nokogiri::HTML.fragment(view.lc_toast("Saved", after_refresh: true, id: "mine")).at_css("template").inner_html).at_css("[data-slot=toast]")["id"]
      assert_nil fragment(view.lc_toast("Saved")).at_css("template, [data-turbo-permanent]")
    end
  end
end
