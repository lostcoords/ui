require "test_helper"

module Lostcoords::Ui
  class FormTest < HelperTest
    test "a form is an lc-form with the kit's builder" do
      form = fragment(view.lc_form_with(url: "/codes", method: :get, class: "max-w-md") { |f| f.text_field(:code) }).at_css("form")

      assert_equal %w[lc-form max-w-md], form["class"].split
      assert_equal "get", form["method"]
      assert_nil form["data-slot"]
      assert_equal "lc-input lc-input--outline lc-input--md", form.at_css("input[name=code]")["class"]
    end

    test "variant: :card makes the form the card and gap: makes it a stack" do
      card = fragment(view.lc_form_with(url: "/codes", variant: :card, padding: :sm) { "" }).at_css("form")
      assert_equal %w[lc-form lc-card lc-card--padding-sm lc-stack lc-stack--inset], card["class"].split
      assert_equal "card", card["data-slot"]

      stack = fragment(view.lc_form_with(url: "/codes", gap: :content) { "" }).at_css("form")
      assert_equal %w[lc-form lc-stack], stack["class"].split
      assert_raises(ArgumentError) { view.lc_form_with(url: "/codes", gap: :huge) { "" } }
      assert_raises(ArgumentError) { view.lc_form_with(url: "/codes", variant: :card, padding: :xl) { "" } }
      assert_equal "card: was removed in 0.24.0; use variant: :card", assert_raises(ArgumentError) { view.lc_form_with(url: "/codes", card: true) { "" } }.message
    end

    test "lc_form_with takes form_with's own options, html: among them" do
      form = fragment(view.lc_form_with(url: "/projects", scope: :project, method: :patch, html: { class: "m-0", hidden: true, data: { turbo_frame: "_top" } }, class: "grid", data: { controller: "x" }) { "" }).at_css("form")

      assert_equal %w[lc-form m-0 grid], form["class"].split
      assert_equal [ "_top", "x", true ], [ form["data-turbo-frame"], form["data-controller"], form.key?("hidden") ]
      assert_equal "patch", form.at_css("input[name=_method]")["value"]
    end

    test "validate: marks the form for live validation, on leaving a field or as a person types" do
      form = ->(**options) { fragment(view.lc_form_with(url: "/projects", **options) { "" }).at_css("form") }

      assert_equal "", form.(validate: true)["data-lc-validate"]
      assert_equal "input", form.(validate: :input)["data-lc-validate"]
      assert_nil form.(validate: false)["data-lc-validate"]
      assert_raises(ArgumentError) { form.(validate: :blur) }
    end

    test "warn_unsaved: asks the translated question, or the form's own, and draft: keeps a draft" do
      form = ->(**options) { fragment(view.lc_form_with(url: "/projects", **options) { "" }).at_css("form") }

      warned = form.(warn_unsaved: true)
      assert_equal [ "Leave this page?", "Your changes haven't been saved.", "Leave" ],
        %w[data-lc-warn-unsaved data-lc-warn-unsaved-description data-lc-warn-unsaved-accept].map { warned[it] }
      assert_equal [ "Discard your changes?", "Discard" ], %w[data-lc-warn-unsaved-discard data-lc-warn-unsaved-discard-accept].map { warned[it] }
      own = form.(warn_unsaved: "Discard this project?")
      assert_equal [ "Discard this project?" ] * 2, %w[data-lc-warn-unsaved data-lc-warn-unsaved-discard].map { own[it] }
      assert_equal "", form.(draft: true)["data-lc-draft"]
      plain = form.()
      assert_equal [ nil, nil, nil ], %w[data-lc-warn-unsaved data-lc-draft data-lc-dirty].map { plain[it] }
      I18n.with_locale(:ja) { assert_equal "このページから移動しますか？", form.(warn_unsaved: true)["data-lc-warn-unsaved"] }
    end

    test "a guarded form rendered with a model's errors starts dirty: what it shows has not saved" do
      form = ->(model, **options) { fragment(view.lc_form_with(model: model, url: "/projects", **options) { "" }).at_css("form") }

      assert form.(DocsProject.invalid_example, warn_unsaved: true).key?("data-lc-dirty")
      assert form.(DocsProject.invalid_example, draft: true).key?("data-lc-dirty")
      assert_not form.(DocsProject.new, warn_unsaved: true).key?("data-lc-dirty")
      assert_not form.(DocsProject.invalid_example).key?("data-lc-dirty")
    end

    test "auto_submit: and optimistic: mark the form for the request layer" do
      form = ->(**options) { fragment(view.lc_form_with(url: "/notes", **options) { "" }).at_css("form") }

      assert_equal [ nil, nil, nil ], form.().then { [ it["data-lc-autosubmit"], it["data-lc-autosubmit-delay"], it["data-lc-optimistic"] ] }
      assert_equal [ "", nil ], form.(auto_submit: true).then { [ it["data-lc-autosubmit"], it["data-lc-autosubmit-delay"] ] }
      assert_equal [ "", "600" ], form.(auto_submit: 600).then { [ it["data-lc-autosubmit"], it["data-lc-autosubmit-delay"] ] }
      assert_equal [ "change", nil ], form.(auto_submit: :change).then { [ it["data-lc-autosubmit"], it["data-lc-autosubmit-delay"] ] }
      assert_equal "connect", form.(auto_submit: :connect)["data-lc-autosubmit"]
      optimistic = { "#note-3" => { "data-archived" => "" }, ":scope button" => { "aria-pressed" => true, "hidden" => nil } }
      assert_equal JSON.parse(optimistic.to_json), JSON.parse(form.(optimistic: optimistic)["data-lc-optimistic"])
      assert_equal "{}", form.(optimistic: {})["data-lc-optimistic"]

      assert_raises(ArgumentError) { form.(auto_submit: -1) }
      assert_raises(ArgumentError) { form.(auto_submit: "soon") }
      assert_raises(ArgumentError) { form.(auto_submit: :blur) }
      assert_raises(ArgumentError) { form.(optimistic: { "#note" => "archived" }) }
    end
  end
end
