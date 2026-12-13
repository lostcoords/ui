require "test_helper"
require "lostcoords/ui/stylesheet_check"

module Lostcoords::Ui
  # The checker on stylesheets as Tailwind 4 builds them, minified and flattened.
  class StylesheetCheckTest < ActiveSupport::TestCase
    test "a selector keyed on a class, id, attribute, element or a bucketed pseudo passes" do
      assert_equal [], kinds(%(.card>h2,.card>h3{margin:0}#main{color:red}[data-open] .item{color:red}ul>li{color:red}:root{--x:1}:focus-visible{outline:0}.x:is(.a){color:red}:where([aria-busy=true]) .in-aria-busy\\:opacity-50{opacity:.5}.group-data-\\[open\\]\\:block:is(:where(.group)[data-open] *){display:block}))
    end

    test "a rule whose last part has no key is unkeyed, with the fix its shape needs" do
      css = %(.toolbar>*{flex:none}:is(.a,.b){color:red}@media (width>=40rem){:where(.space-y-2>:not(:last-child)){margin:0}}::view-transition-old(root){animation:none})

      assert_equal %i[unkeyed unkeyed unkeyed unkeyed], kinds(css)
      messages = check(css).map(&:message)
      assert_match(/\A`\.toolbar>\*` names no class.*; put a class or attribute on the element/, messages[0])
      assert_match(/; write a plain selector list/, messages[1])
      assert_match(/\A`:where\(\.space-y-2>:not\(:last-child\)\)` in @media \(width>=40rem\) names no class.*; use gap/, messages[2])
      assert_match(/; write :root::view-transition-old\(root\)\z/, messages[3])
    end

    test "a :has() on the root that searches the page fails, and one at a fixed depth passes" do
      assert_equal %w[body:has(dialog[open]) :root:has(.sheet[data-open]) html:has(>body\ .x)], check(%(body:has(dialog[open]){overflow:hidden}:root:has(.sheet[data-open]){overflow:hidden}html:has(>body .x){color:red})).map(&:selector)
      assert_equal [], kinds(%(html:has(>body>dialog[open]){overflow:hidden}:root:has(>body[data-lock]){overflow:hidden}.list:has(.item){color:red}))
    end

    test "group-has-*, peer-has-* and group-aria-busy-* restyle the page" do
      css = %(.group-has-\\[\\:checked\\]\\:block:is(:where(.group):has(:checked) *){display:block}.peer-has-\\[input\\:focus\\]\\:block:is(:where(.peer):has(:is(input:focus))~*){display:block}.group-aria-busy\\:opacity-50:is(:where(.group)[aria-busy=true] *){opacity:.5})

      assert_equal %i[universal_has universal_has busy_ancestor], kinds(css)
      assert_match(/group-has-\* or peer-has-\*.*@custom-variant/, check(css).first.message)
      assert_match(/use in-aria-busy:/, check(css)[2].message)
    end

    test "a bare element or attribute after a :has() restyles the subtree under the ancestors of every change" do
      bad = %(.card:has(.link) a{position:relative}.field:has(.chip)>[data-slot=input]{flex-basis:0}.card:has(.link):hover{color:red}.field:has([aria-invalid=true])>.label{color:red}.row:has(>th)+tr>td{color:red})

      assert_equal %i[has_target has_target], kinds(bad)
      assert_match(/set the :has\(\) element's own variables/, check(bad).first.message)
    end

    test "an allowed selector passes, written with spaces or without, and needs a reason" do
      assert_equal [], kinds(%(::selection{color:red}.list>*{margin:0}), allow: { "::selection" => "highlights inherit only in Chromium", ".list > *" => "the host's own children" })

      error = assert_raises(ArgumentError) { StylesheetCheck.new("", allow: { "::selection" => " " }) }
      assert_match(/::selection/, error.message)
    end

    test "an allowed selector that no rule needs any more fails, so the allowlist only shrinks" do
      css = %(.list>*{margin:0}.card>h2{margin:0}@media (forced-colors:active){.panel>*{outline:0}})
      allow = { ".list > *" => "the host's own children", ".gone > *" => "a component the app removed", ".card>h2" => "keyed already", ".panel>*" => "only under forced colours" }

      findings = check(css, allow:)
      assert_equal %i[stale_allow stale_allow stale_allow], findings.map(&:kind)
      assert_equal %w[.gone>* .card>h2 .panel>*], findings.map(&:selector)
      assert_match(/\A`\.gone>\*` is allowed, but no rule in the stylesheet needs it any more; delete it from the allowlist\z/, findings.first.message)
    end

    test "rules Chromium collects only when the visitor asks for the mode are skipped" do
      assert_equal [], kinds(%(@media (forced-colors:active){*{forced-color-adjust:auto}}@media (prefers-reduced-motion:reduce){*{animation:none}}@layer properties{@supports (x:y){*,:before,:after{--tw-x:0}}}))
    end

    test "skip_kit leaves out the kit's layers, nested or dotted, and nothing else" do
      css = %(@layer components.lc{.lc-a>*{margin:0}}@layer components{@layer lc-context{.lc-b>*{margin:0}}.host>*{margin:0}}@layer utilities{.lc-like>*{margin:0}})

      assert_equal %w[.host>* .lc-like>*], check(css, skip_kit: true).map(&:selector)
      assert_equal 4, check(css).size
    end

    test "a baseline's rules are expected once each, in the same context" do
      baseline = %(@layer base{*,:after{box-sizing:border-box}})
      css = %(@layer base{*,:after{box-sizing:border-box}*{margin:0}}@layer utilities{:after{content:""}})

      assert_equal [ [ "*", [ "@layer base" ] ], [ ":after", [ "@layer utilities" ] ] ], check(css, baseline:).map { |finding| [ finding.selector, finding.at_rules ] }
    end

    test "comments, strings and keyframes don't read as rules" do
      assert_equal [], kinds(%(/* :is(.a,.b){} */.icon:before{content:"*{"}@keyframes spin{0%{rotate:0}to{rotate:1turn}}))
    end

    private
      def check(css, **options) = StylesheetCheck.new(css, **options).findings

      def kinds(css, **options) = check(css, **options).map(&:kind)
  end
end
