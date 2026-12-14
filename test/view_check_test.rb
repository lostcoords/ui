require "test_helper"
require "lostcoords/ui/test/view_assertions"
require "lostcoords/ui/test/contract_assertions"

module Lostcoords::Ui
  # assert_lc_views and ViewCheck, each rule on a fixture of a mistake an app made.
  class ViewCheckTest < ActiveSupport::TestCase
    include Test::ViewAssertions
    include Test::ContractAssertions

    test "a kit class by hand on an element a helper renders, and not on one no helper renders" do
      found = run_check(
        # shirabe: 45 hand-written cards, lc-card--padding-none p-5.
        "app/views/kanji/radical.html.erb" => <<~ERB,
          <div class="lc-card lc-card--padding-none p-5"><%= yield %></div>
          <label class="lc-button lc-button--secondary"><input type="file" class="sr-only" aria-label="Photo"></label>
          <%= form_with url: "/x" do |form| %>
            <%= form.submit "Save", class: "lc-button lc-button--primary" %>
          <% end %>
          <%= tag.div class: "@container grid lc-card" do %><% end %>
          <button type="button" class="lc-picker-option">EUR</button>
          <%= lc_card class: "lc-card--padding-none" do %><% end %>
        ERB
        "app/javascript/controllers/row_controller.js" => %(this.element.classList.add("lc-button")\n)
      )

      assert_equal [ [ "app/javascript/controllers/row_controller.js", 1 ], [ "app/views/kanji/radical.html.erb", 1 ], [ "app/views/kanji/radical.html.erb", 6 ], [ "app/views/kanji/radical.html.erb", 8 ] ], where(found, :kit_class)
      first = found.find { |finding| finding.line == 1 && finding.path.end_with?("erb") }
      assert_match(/`lc-card lc-card--padding-none` by hand: the classes of lc_card; render the element with the helper/, first.message)
      assert_match(/`lc-card--padding-none` is the kit's own class on lc_card; (?:pass padding: :none|ask the kit for an option)/, found.find { |finding| finding.line == 8 }.message)
    end

    test "a rule under a kit part's context that sets an attribute-only subject restyles it (shirabe application.css:2202)" do
      found = run_check("app/assets/tailwind/application.css" => <<~CSS)
        .lc-app-header .lc-nav-list [aria-current="page"] { color: red; }
        .lc-app-header .own-thing { margin: 0; }
      CSS

      assert_equal [ 1 ], lines(found, :restyle)
    end

    test "an lc- name in a sentence is prose, and one in code is a name" do
      names = in_app(
        "app/views/x.html.erb" => <<~ERB,
          <p>Use the lc-nonesuch-thing class, or lc-other-thing when it is set up.</p>
          <div class="lc-nonesuch-thing"></div>
          <%= t("Run bunx lc-prose-only to check the views") %>
        ERB
        "app/models/x.rb" => %(NOTE = "the lc-prose-too class is yours"\n)
      ) { |root| Contract.unpublished(root:).map { |path, line, name| [ path, line, name ] } }

      assert_equal [ [ "app/views/x.html.erb", 2, "lc-nonesuch-thing" ] ], names
    end

    test "class: on a kit helper places it; a look the kit sets fails naming the option, across lines" do
      found = run_check("app/views/groups/_batch.html.erb" => <<~ERB)
        <%# wariwari's bulk edit bar: a ghost button made smaller by hand. %>
        <%= lc_button "Done", variant: :ghost, **options,
          class: "shrink-0 px-0 size-11 w-full mt-2 sm:col-span-2 self-end absolute",
          data: { action: "bulk-transactions#stop" } %>
        <%= lc_icon "check", class: "size-4 text-primary" %>
      ERB

      looks = found.select { |finding| finding.rule == :look_class }
      assert_equal [ 3, 3 ], looks.map(&:line)
      assert_match(/`px-0` overrides its padding of lc_button.*use size: \(sm, md, lg\)/, looks.first.message)
      assert_match(/`size-11` overrides its size or height of lc_button.*use size:/, looks.last.message)
    end

    test "an arbitrary variant into a kit component's parts, in markup and on a helper's class:" do
      found = run_check(
        # sagyocafe's map search hid lc_search's icon with [&>svg]:hidden.
        "app/views/maps/_search_bar.html.erb" => <<~ERB,
          <%= lc_search label: t("search.label"), src: "/suggestions",
            trigger_label: "Area", id: "map-search",
            aria: { label: "Search" },
            class: "min-h-control-md w-full bg-transparent [&>svg]:hidden" %>
          <div class="flex [&_.lc-avatar]:size-6 [&_p]:text-sm"></div>
        ERB
        # shirabe restyled the app header's bar; setting a variable is how to restyle it.
        "app/assets/tailwind/application.css" => <<~CSS
          .lc-app-header > [data-slot="app-header-bar"] {
            transition: padding 500ms;
          }
          .lc-button { --lc-button-bg: var(--brand); }
          [data-slot="map-pin"] { animation: drop 1s; }
          .lc-panel:popover-open { --_lc-panel-from: translateY(-4px); }
        CSS
      )

      assert_equal [ [ "app/assets/tailwind/application.css", 1 ], [ "app/views/maps/_search_bar.html.erb", 4 ], [ "app/views/maps/_search_bar.html.erb", 5 ] ], where(found, :restyle)
      assert_match(/`\[&>svg\]:hidden` reaches into a kit component's parts \(lc_search\)/, found.find { |finding| finding.rule == :restyle && finding.line == 4 }.message)
      assert_match(/sets transition on a kit component or its parts; set its --lc-\* variables/, found.find { |finding| finding.rule == :restyle && finding.line == 1 }.message)
      assert_includes found.map { |finding| [ finding.rule, finding.line ] }, [ :look_class, 4 ]
      assert_equal [ 6 ], found.select { |finding| finding.rule == :private_variable }.map(&:line)
    end

    test "names the contract doesn't publish, and the private --_lc-*" do
      files = {
        # sagyocafe's pin shadow named a variable the kit never published.
        "app/views/place_submissions/_form.html.erb" => %(<div role="img" aria-label="Pin" class="size-7 rounded-full shadow-(--lc-shadow-md)"></div>\n),
        # shirabe moved menus with the kit's working value.
        "app/assets/tailwind/application.css" => ".lc-panel { --_lc-panel-from: scale(0.94); }\n"
      }
      found = run_check(files)

      assert_equal [ [ :private_variable, 1 ], [ :unpublished, 1 ] ], found.map { |finding| [ finding.rule, finding.line ] }.sort
      assert_match(/`--lc-shadow-md` is not in lostcoords-ui/, found.find { |finding| finding.rule == :unpublished }.message)
      in_app(files) do |root|
        failure = assert_raises(Minitest::Assertion) { assert_lc_contract(root:) }
        assert_match(%r{app/assets/tailwind/application.css:1: --_lc-panel-from}, failure.message)
      end
    end

    test "the kit's controllers wired by hand" do
      found = run_check(
        # wariwari's feedback button and shirabe's lightbox wired lc-dialog themselves.
        "app/views/shared/_feedback_button.html.erb" => <<~ERB,
          <div data-controller="lc-dialog">
            <button type="button" data-action="lc-dialog#open">Feedback</button>
            <button type="button" data-action="click->lc-dialog#close">Close</button>
          </div>
          <%= tag.div data: { controller: "lc-sheet" } %>
          <div data-controller="lc-nonesuch"></div>
        ERB
        "app/javascript/sheet.js" => %(element.setAttribute("data-controller", "lc-menu")\n),
        # A row of yours that a popover runs from, and the 0.25 action it replaces.
        "app/views/shared/_member_row.html.erb" => %(<div data-lc-popover data-lc-popover-row></div>\n),
        "app/views/shared/_old_row.html.erb" => %(<div data-lc-popover data-action="click->lc-popover#toggleFromRow"></div>\n),
        # An action the snap sheet publishes for a button of yours (Contract.actions).
        "app/views/shared/_sheet_rest.html.erb" => %(<button data-action="lc-snap-sheet#settle" data-lc-snap-sheet-snap-param="full">Full</button>\n)
      )

      assert_equal [ [ "app/javascript/sheet.js", 1 ], [ "app/views/shared/_feedback_button.html.erb", 1 ], [ "app/views/shared/_feedback_button.html.erb", 2 ], [ "app/views/shared/_feedback_button.html.erb", 3 ], [ "app/views/shared/_feedback_button.html.erb", 5 ], [ "app/views/shared/_old_row.html.erb", 1 ] ], where(found, :hand_wired)
      messages = found.select { |finding| finding.rule == :hand_wired }.map(&:message)
      assert_match(/data-controller="lc-menu" wires the kit's controller by hand; mark the element data-lc-menu.*panelFor/, messages[0])
      assert_match(/data-controller="lc-dialog" wires the kit's controller by hand; render lc_dialog.*data-lc-dialog-open/, messages[1])
      assert_match(/`lc-dialog#open`.*data-lc-dialog-open="<id>"/, messages[2])
      assert_match(/`lc-popover#toggleFromRow`.*mark the row data-lc-popover-row/, messages.last)
    end

    test "a popover that is a FloatingPanel's panel (data-slot=\"panel\") passes; any other popover is a hand-built widget" do
      found = run_check(
        "app/views/shared/_calculator.html.erb" => <<~ERB
          <div popover data-slot="panel"></div>
          <%= tag.div popover: true, data: { slot: "panel" } %>
          <div popover="manual"></div>
          <%= tag.div popover: true %>
        ERB
      )

      assert_equal [ 3, 4 ], lines(found, :hand_built_widget)
    end

    test "a hand-rolled stack's message says lc_stack is flex, so a child's justify-self needs self" do
      found = run_check("app/views/a.html.erb" => %(<div class="grid gap-3"></div>\n))

      assert_match(/lc_stack is flex, so a child's justify-self-\* needs self-\*/, found.find { it.rule == :hand_rolled_stack }.message)
    end

    test "hide with the hidden attribute, except at a breakpoint" do
      found = run_check(
        # shirabe's Feedback button stayed hidden: the class fought the button's own display.
        "app/views/shared/_feedback.html.erb" => <<~ERB,
          <%= lc_icon_button "Feedback", icon: "chat-bubble-left", class: "hidden" %>
          <%= lc_icon_button "Feedback", icon: "chat-bubble-left", class: "hidden sm:inline-flex" %>
          <%= lc_icon_button "Feedback", icon: "chat-bubble-left", hidden: true %>
        ERB
        "app/javascript/controllers/panel_controller.js" => %(this.panelTarget.classList.toggle("hidden", !open)\n)
      )

      assert_equal [ [ "app/javascript/controllers/panel_controller.js", 1 ], [ "app/views/shared/_feedback.html.erb", 1 ] ], where(found, :hidden_class)
    end

    test "behaviour the kit has, built again, warns and never fails" do
      files = {
        "app/javascript/helpers/receipt.js" => <<~JS,
          if (navigator.share) await navigator.share({ files })
          this.observer = new IntersectionObserver(() => {})
          localStorage.setItem("theme", "dark")
          dialog.showModal()
        JS
        "app/javascript/helpers/registered.js" => %(import { registerDialog } from "lostcoords/ui/helpers/dialog"\nregisterDialog(dialog); dialog.showModal()\n),
        "app/views/groups/_create_form.html.erb" => <<~ERB
          <% spinner = "lc-pending:after:animate-spin" %>
          <%= lc_button "Create", type: "submit", class: spinner %>
          <progress value="3" max="10"></progress>
        ERB
      }
      found = run_check(files)

      assert_equal [ [ "app/javascript/helpers/receipt.js", 1 ], [ "app/javascript/helpers/receipt.js", 2 ], [ "app/javascript/helpers/receipt.js", 3 ], [ "app/javascript/helpers/receipt.js", 4 ], [ "app/views/groups/_create_form.html.erb", 1 ], [ "app/views/groups/_create_form.html.erb", 3 ] ], where(found, :rebuilt)
      assert found.all?(&:warning?)
      # wariwari and sagyocafe searched the contract for the name the message gave (lc_in_view, which no helper renders).
      observer = found.find { |finding| finding.message.start_with?("an IntersectionObserver") }.message
      assert_includes observer, "data-lc-in-view-watch"
      observer.scan(/\blc_\w+/).each { |helper| assert Component.for(helper), "#{helper} is no helper of the kit" }
      in_app(files) do |root|
        assert_output(nil, /warning: app\/javascript\/helpers\/receipt.js:1: rebuilt: navigator.share/) { assert_equal 6, assert_lc_views(root:).size }
      end
    end

    test "a Stimulus target or action in the data: of a control whose data: lands on its wrapper names input_attributes:" do
      # wariwari's upgrade to 0.24 (WARI-87): five controls bound to a <span> or <label>, found by system tests.
      found = run_check("app/views/recurrences/_form.html.erb" => <<~ERB)
        <%= lc_select units, name: "unit", data: { repeat_picker_target: "unit" } %>
        <%= lc_input name: "q", type: :search, icon: "magnifying-glass", data: { lc_currency_picker_target: "search", action: "input->currency-picker#filter" } %>
        <%= lc_input name: "amount", icon: "banknotes", data: { form_target: "amount" } %>
        <%= lc_checkbox "Include", name: "split[include]", "data-action": "change->split#toggle" %>
        <%= lc_switch "Select all", data: { "bulk-selection-target": "all" } %>
        <%= lc_select units, name: "ok", input_attributes: { data: { repeat_picker_target: "unit" } } %>
        <%= lc_input name: "plain", data: { form_target: "plain" } %>
        <%= lc_checkbox "Mine", data: { controller: "toggle", action: "change->toggle#flip", slot: "mine" } %>
        <%= lc_button "Go", data: { form_target: "go", action: "form#go" } %>
      ERB

      assert_equal [ 1, 2, 2, 3, 4, 5 ], lines(found, :wrapped_data)
      assert_equal %w[repeat_picker_target lc_currency_picker_target action form_target action bulk_selection_target], found.select { it.rule == :wrapped_data }.map(&:token)
      assert_match(/lands on its <span>, not on the control.*input_attributes: \{ data: \{ repeat_picker_target: … \} \}/, found.find { it.rule == :wrapped_data }.message)
    end

    test "the form builder's controls are checked the same: html_options and choice keywords land on the wrapper" do
      found = run_check("app/views/recurrences/_form.html.erb" => <<~ERB)
        <%= lc_form_with model: @plan do |f| %>
          <%= f.select :unit, units, {}, data: { repeat_picker_target: "unit" } %>
          <%= f.text_field :q, icon: "magnifying-glass", data: { currency_picker_target: "search" } %>
          <%= f.choice :include, "data-action": "change->split#toggle" %>
          <%= f.field :unit, as: :select, choices: units, data: { unit_target: "x" } %>
          <%= f.text_field :plain, data: { form_target: "plain" } %>
          <%= f.select :ok, units, {}, input_attributes: { data: { repeat_picker_target: "unit" } } %>
          <%= f.check_box :remember, data: { form_target: "remember" } %>
        <% end %>
      ERB

      assert_equal [ 2, 3, 4, 5 ], lines(found, :wrapped_data)
      assert_equal %w[repeat_picker_target currency_picker_target action unit_target], found.select { it.rule == :wrapped_data }.map(&:token)
      assert_match(/on f\.select lands on its <span>/, found.find { it.rule == :wrapped_data }.message)
    end

    test "a finding about a field, a tabindex or an image takes its name, value or src as its token, to allow it apart from its neighbours" do
      files = { "app/views/a.html.erb" => %(<input name="nick" type="text">\n<input name="city" type="text">\n<div tabindex="3"></div>\n<img src="/a.png">\n) }
      found = run_check(files, rules: %i[unlabelled tabindex img_alt img_size])
      assert_equal %w[nick city 3 /a.png /a.png], found.map(&:token)
      assert_equal [ :unlabelled ], run_check(files, allow: { "app/views/a.html.erb:unlabelled:nick" => "a, b, c" }, rules: %i[unlabelled]).map(&:rule).uniq.then { it - [ :stale_allow ] }
    end

    test "a script that reads the phone breakpoint or reduced motion itself, and one that looks up a removed controller" do
      # wariwari's house rules (WARI-87), which ViewCheck now holds for every app.
      sm = ViewCheck::Kit.phone_width
      found = run_check(
        "app/javascript/controllers/hero_controller.js" => <<~JS,
          const phone = window.matchMedia("(width < 40rem)").matches
          if (window.innerWidth < #{sm}) this.compact()
          if (width <= #{sm + 1}) this.compact()
          const still = matchMedia('(prefers-reduced-motion: reduce)').matches
          if (window.innerWidth < #{sm + 384}) this.wide()
          // window.innerWidth < #{sm}
          window.matchMedia("(pointer: coarse)")
          import { isSheetViewport, prefersReducedMotion } from "lostcoords/ui/helpers/viewport"
        JS
        "app/javascript/controllers/panel_controller.js" => <<~JS
          const menu = this.application.getControllerForElementAndIdentifier(this.element.closest("[data-x]"), "lc-menu")
          this.application.getControllerForElementAndIdentifier(this.element, "lc-avatar-upload")
          this.application.getControllerForElementAndIdentifier(this.element, "own-thing")
        JS
      )

      assert_equal [ 1, 2, 3, 4 ], lines(found, :own_viewport)
      assert_equal %w[width width width prefers-reduced-motion], found.select { it.rule == :own_viewport }.map(&:token)
      assert_match(/`matchMedia\("\(width < 40rem\)"\)` reads the viewport breakpoint in the script; import \{ atLeast, isAtLeast, isSheetViewport, PHONE_QUERY, prefersReducedMotion \} from "lostcoords\/ui\/helpers\/viewport"/, found.first.message)
      assert_equal [ [ "app/javascript/controllers/panel_controller.js", 1 ] ], where(found, :hand_wired)
      assert_equal %w[lc-menu], found.select { it.rule == :hand_wired }.map(&:token)
      assert_match(/panelFor/, found.find { it.rule == :hand_wired }.message)
      %w[atLeast isAtLeast isSheetViewport PHONE_QUERY prefersReducedMotion].each { |name| assert_includes Engine.root.join("packages/ui/js/helpers/viewport.js").read, "export #{name == "PHONE_QUERY" ? "const" : "function"} #{name}" }
    end

    test "a variable on :root set to the value the kit sets it to once is restated" do
      tokens = ViewCheck::Kit.theme_tokens
      same = tokens.find { |_, values| values.size == 1 && !values.first.include?("var(") }
      darkens = tokens.find { |_, values| values.size > 1 }
      assert same && darkens, "the theme has a variable of one value and one that changes in dark mode"
      found = run_check("app/assets/tailwind/tokens.css" => <<~CSS)
        :root {
          #{same[0]}: #{same[1].first};
          #{darkens[0]}: #{darkens[1].first};
          --own-width: 40rem;
          --lc-breakpoint-nothing: 1px;
        }
        .card { #{same[0]}: #{same[1].first}; }
        html[data-theme="dark"] { #{same[0]}: #{same[1].first}; }
        @theme { #{same[0]}: #{same[1].first}; #{darkens[0]}: #{darkens[1].first}; --color-brand: #123456; }
      CSS

      assert_equal [ 2, 9 ], lines(found, :restated_token)
      assert_equal [ same[0], same[0] ], found.select { it.rule == :restated_token }.map(&:token)
      assert_match(/is the kit's own value; delete it/, found.first.message)
    end

    test "allow: keys the finding by its token, so an edit above it keeps it, and the other forms still work" do
      files = { "app/views/a.html.erb" => %(\n\n<div tabindex="2"></div>\n<%= lc_select [], data: { unit_target: "x" } %>\n) }

      assert_empty run_check(files, allow: { "app/views/a.html.erb:tabindex" => "a roving tab stop", "app/views/*.erb:wrapped_data:unit_target" => "the span is the target", "app/views/a.html.erb:unlabelled" => "labelled elsewhere" })
      stale = run_check(files, allow: { "app/views/a.html.erb:3:tabindex" => "a", "app/views/*.erb:wrapped_data:other_target" => "b" }, rules: %i[tabindex wrapped_data])
      assert_equal [ :wrapped_data, :stale_allow ], stale.map(&:rule)
      assert_equal %w[wrapped_data unit_target], [ stale.first.rule.to_s, stale.first.token ]
      assert_empty run_check(files, allow: { "app/views/a.html.erb:3:tabindex" => "a", "app/views/a.html.erb:wrapped_data" => "d", "app/views/a.html.erb:unlabelled" => "e" })
      assert_equal "allow: \"app/views/a.html.erb:hand_wired_thing\" is not \"path:rule\", \"path:rule:token\" (the class or name in the finding, as `quoted` in its message), \"path:line:rule\" or a Regexp; the rules are #{ViewCheck::RULES.keys.join(", ")}",
        assert_raises(ArgumentError) { run_check(files, allow: { "app/views/a.html.erb:hand_wired_thing" => "x" }) }.message
      assert_raises(ArgumentError) { run_check(files, allow: { "app/views/a.html.erb:3:tabindex:2" => "x" }) }
    end

    test "images need alt and dimensions, and the first one no lazy loading" do
      found = run_check("app/views/errors/show.html.erb" => <<~ERB)
        <img src="/a.png">
        <img src="/a.png" alt="" width="40" height="40">
        <%= image_tag "warikun-shadow.png", class: "w-48 sm:w-60", alt: "Warikun" %>
        <%= image_tag "logo.svg", alt: "", class: "size-10" %>
        <img src="/hero.avif" alt="" width="800" height="600" loading="lazy" fetchpriority="high">
        <%= image_tag "warikun-celebrate.svg", alt: "", class: "block w-64 h-auto" %>
        <img src="/b.png" alt="" class="w-64 h-auto">
        <%= image_tag "logo.svg", alt: "", class: "w-10 h-10" %>
      ERB

      assert_equal [ 1 ], lines(found, :img_alt)
      assert_equal [ 1, 3, 6, 7 ], lines(found, :img_size)
      assert_equal [ 5 ], lines(found, :lazy_priority)
      assert_match(/lc_image/, found.find { it.rule == :img_size && it.line == 6 }.message)
    end

    test "form controls need a label, a type and the autocomplete their data asks for" do
      found = run_check("app/views/accounts/_form.html.erb" => <<~ERB)
        <input type="text" name="q">
        <label for="query">Query</label><input id="query" type="text">
        <label>Name <input type="text" name="nickname_for_team" autocomplete="off"></label>
        <%= search_field_tag "q", nil, placeholder: "Search" %>
        <input name="note" aria-label="Note">
        <input type="email" name="user[email]" aria-label="Email">
        <%= lc_field label: "Email", id: "email" do %><%= lc_input type: :email, name: "email", id: "email" %><% end %>
        <%= lc_list_row "Public", as: :label do %><%= form.check_box :public, role: "switch" %><% end %>
        <%= label_tag id, label, class: "sr-only" %>
        <%= tag.input type: "text", id: id, inputmode: "decimal", autocomplete: "off" %>
        <%= form_with url: "/session" do |f| %>
          <%= f.label :password %>
          <%= f.password_field :password %>
        <% end %>
        <input type="hidden" name="token">
        <%= radio_button_tag "import[source]", "csv", true, hidden: true %>
        <select id="category" class="sr-only" tabindex="-1" aria-hidden="true"></select>
      ERB

      assert_equal [ 1 ], lines(found, :unlabelled)
      assert_equal [ 4 ], lines(found, :placeholder_label)
      assert_equal [ 5 ], lines(found, :input_type)
      assert_equal [ 6, 13 ], lines(found, :autocomplete)
      assert_match(/add autocomplete="email"/, found.find { |finding| finding.rule == :autocomplete }.message)
    end

    test "an icon-only button or link needs a name" do
      found = run_check("app/views/pricing/_demo.html.erb" => <<~ERB)
        <%= lc_button icon: "x-mark", variant: :ghost %>
        <%= lc_button icon: "x-mark", variant: :ghost, aria: { label: "Done" } %>
        <button type="button"><%= lc_icon "x-mark" %></button>
        <button type="button" aria-label="Close"><%= lc_icon "x-mark" %></button>
        <%= link_to root_path do %>
          <%= lc_icon "home" %>
        <% end %>
        <%= link_to root_path do %><%= lc_icon "home" %> Home<% end %>
        <a href="/"><svg viewBox="0 0 1 1"></svg><span class="sr-only">Home</span></a>
      ERB

      assert_equal [ 1, 3, 5 ], lines(found, :unnamed_icon)
      assert_match(/use lc_icon_button, which takes the name as its label/, found.find { |finding| finding.rule == :unnamed_icon }.message)
    end

    test "the page's own rules: zoom, paste, tab order, transitions, unload and no-store" do
      found = run_check(
        "app/views/layouts/application.html.erb" => <<~ERB,
          <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
          <input type="password" name="password" autocomplete="current-password" aria-label="Password" onpaste="return false">
          <div tabindex="3"></div><div tabindex="0"></div><div tabindex="-1"></div>
          <div class="transition-all hover:scale-105"></div>
        ERB
        "app/assets/tailwind/app.css" => ".card { transition: all 0.2s; }\n.row { transition: opacity 0.2s, transform 0.2s; }\n",
        "app/javascript/beacon.js" => %(window.addEventListener("unload", () => send())\nwindow.addEventListener("pagehide", () => send())\n),
        # shirabe's menus page kept itself out of the back-forward cache.
        "app/controllers/menus_controller.rb" => %(class MenusController < ApplicationController\n  def show\n    response.headers["Cache-Control"] = "no-store"\n  end\nend\n),
        "app/controllers/api/tokens_controller.rb" => %(class Api::TokensController < ActionController::API\n  before_action { response.headers["Cache-Control"] = "no-store" }\nend\n)
      )

      assert_equal [ [ :viewport_zoom, 1 ], [ :paste_blocked, 2 ], [ :tabindex, 3 ], [ :transition_all, 4 ] ], found.select { |finding| finding.path.end_with?("erb") }.map { |finding| [ finding.rule, finding.line ] }
      assert_equal [ [ "app/assets/tailwind/app.css", 1 ] ], where(found, :transition_all).reject { |path, _| path.end_with?("erb") }
      assert_equal [ [ "app/javascript/beacon.js", 1 ] ], where(found, :unload)
      assert_equal [ [ "app/controllers/menus_controller.rb", 3 ] ], where(found, :no_store)
    end

    test "a row marked for motion through a morph has an id" do
      found = run_check(
        "app/views/days/_day.html.erb" => <<~ERB,
          <li data-motion="added">Mon</li>
          <li id="<%= dom_id(day) %>" data-motion="added">Tue</li>
          <li data-motion="saved">Wed</li>
          <li <%= tag_options %> data-motion="added">Thu</li>
          <html data-motion="reduced">
        ERB
        "app/views/layouts/application.html.erb" => %(<html data-motion="none"><body data-motion="x"></body></html>\n)
      )

      found = found.select { |finding| finding.rule == :morph_without_id }

      assert_equal [ [ :morph_without_id, 1 ], [ :morph_without_id, 3 ] ], found.map { |finding| [ finding.rule, finding.line ] }
      assert_equal %w[data-motion data-motion], found.map(&:token)
      assert_match(/give it one/, found.first.message)
      kit = run_check({ "app/views/days/_day.html.erb" => %(<li data-lc-motion="added">Mon</li>\n<li id="x" data-lc-motion="saved">Tue</li>\n) }).select { |finding| finding.rule == :morph_without_id }
      assert_equal [ [ 1, "data-lc-motion" ] ], kit.map { |finding| [ finding.line, finding.token ] }
      assert_empty run_check({ "app/views/days/_day.html.erb" => %(<li data-motion="added">Mon</li>\n) }, allow: { "app/views/days/_day.html.erb:morph_without_id" => "the days never reorder" })
    end

    test "allow: needs a reason, keeps what it names, and fails once nothing needs it" do
      files = { "app/views/a.html.erb" => %(<div tabindex="2"></div>\n<img src="/a.png" alt="" width="1" height="1" loading="lazy" fetchpriority="high">\n) }

      assert_raises(ArgumentError) { run_check(files, allow: { "app/views/a.html.erb:tabindex" => " " }) }
      assert_empty run_check(files, allow: { "app/views/*.html.erb:tabindex" => "a roving tab stop", /fetchpriority/ => "a test" })
      stale = run_check(files, allow: { "app/views/a.html.erb:1:tabindex" => "kept", "app/views/a.html.erb:2:tabindex" => "gone", "app/views/a.html.erb:lazy_priority" => "a test" })
      assert_equal [ :stale_allow ], stale.map(&:rule)
      assert_match(/"views:app\/views\/a.html.erb:2:tabindex" is allowed, but no finding needs it any more/, stale.first.message)

      in_app(files) do |root|
        failure = assert_raises(Minitest::Assertion) { assert_lc_views(root:, rules: ViewCheck::WEB_RULES.keys) }
        assert_match(%r{^app/views/a.html.erb:1: tabindex: tabindex="2"}, failure.message)
        assert_lc_views(root:, rules: ViewCheck::KIT_RULES.keys)
      end
    end

    test "every template the docs app renders reads as Ruby" do
      Dir[Rails.root.join("app/views/**/*.erb")].each do |path|
        template = ViewCheck::Template.new(path, File.read(path))
        assert_empty Prism.parse(template.instance_variable_get(:@ruby), partial_script: true).errors, path
      end
    end

    private
      def in_app(files)
        Dir.mktmpdir do |root|
          files.each do |path, text|
            FileUtils.mkdir_p(File.dirname(File.join(root, path)))
            File.write(File.join(root, path), text)
          end
          yield root
        end
      end

      # The findings in an app of these files. A call with only "path" => text passes them as keywords.
      def run_check(files = nil, **options)
        files ||= options.select { |key, _| key.is_a?(String) }
        in_app(files) { |root| ViewCheck.new(root:, **options.select { |key, _| key.is_a?(Symbol) }).findings }
      end

      def where(found, rule) = found.select { |finding| finding.rule == rule }.map { |finding| [ finding.path, finding.line ] }

      def lines(found, rule) = found.select { |finding| finding.rule == rule }.map(&:line)
  end
end
