require "test_helper"
require_relative "house_rules"

class HouseRulesTest < ActiveSupport::TestCase
  test "scrolling containers must make room for keyboard focus, including in variants" do
    css = <<~CSS
      .menu {
        @variant sm { overflow-y: auto; }
        @apply lc-scroll-x;
      }
      /* overflow-x: scroll; */
      .feed { overflow: hidden auto; padding: var(--lc-focus-clearance); }
      .rail { @apply overflow-x-auto; } /* exception: links have inset rings */
      @utility tray { overflow: auto; }
    CSS
    assert_equal [ 2, 8 ], focus_clearance_violations_in("x.css", css).map(&:line)
  end

  def hover_lines(css) = hover_violations_in("x.css", css).map(&:line)

  # A phone keeps :hover on the tapped element, so a hover look must sit where only a pointer that hovers
  # reaches it.
  test "a bare :hover is a violation, and each guarded or excepted form is not" do
    assert_equal [ 2 ], hover_lines(".a {\n  &:hover { translate: 0 -1px; }\n}")
    assert_equal [ 1 ], hover_lines(".a:not(:hover) { opacity: 0.6; }")
    assert_equal [ 2, 3 ], hover_lines(".a {\n  &:is(:hover, :focus-visible) { color: red; }\n  &:hover::after { color: red; }\n}")
    assert_empty hover_lines(".a {\n  @media (hover: hover) { &:hover { color: red; } }\n}")
    assert_empty hover_lines("@media (hover: hover) {\n  .a:hover {\n    color: red;\n  }\n}")
    assert_empty hover_lines(".a {\n  @variant hover { &:enabled { color: red; } }\n}")
    assert_empty hover_lines(".a {\n  @variant motion-safe {\n    @media (hover: hover) {\n      &:hover { translate: 0 -1px; }\n    }\n  }\n}")
    assert_empty hover_lines("/* a comment says :hover */\n.a { color: red; }")
    assert_empty hover_lines("/* exception: a tap should show it too */\n.a:hover { color: red; }")
    assert_empty hover_lines(".a:hover { color: red; } /* exception: the pointer only */")
  end

  test "a guard closed before a rule does not cover it" do
    assert_equal [ 2 ], hover_lines("@media (hover: hover) { .a { color: red; } }\n.b:hover { color: red; }")
  end

  test "the kit's own stylesheets have none" do
    assert_empty hover_violations(tracked_files)
  end
end
