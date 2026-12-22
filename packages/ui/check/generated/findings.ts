// Written by bin/spec from spec/ and config/locales: do not edit.
/** Every finding of the check, from spec/view_check.yml: its rule's place in the README is its number. */
export const FINDINGS = [
  {
    "id": "kit_class",
    "rule": "helper_first",
    "number": 1,
    "check": "views",
    "message": "Helper first: a hand-written kit class",
    "severity": "error"
  },
  {
    "id": "hand_rolled_stack",
    "rule": "helper_first",
    "number": 1,
    "check": "views",
    "message": "A hand-rolled stack is lc_stack",
    "severity": "warning"
  },
  {
    "id": "hand_built_widget",
    "rule": "helper_first",
    "number": 1,
    "check": "views",
    "message": "A hand-built widget a component renders",
    "severity": "warning"
  },
  {
    "id": "look_class",
    "rule": "options_give_the_look",
    "number": 2,
    "check": "views",
    "message": "Options give the look, class: places it",
    "severity": "error"
  },
  {
    "id": "spacing_step",
    "rule": "options_give_the_look",
    "number": 2,
    "check": "views",
    "message": "Spacing is a named step of the kit's, not a number",
    "severity": "warning"
  },
  {
    "id": "state_class",
    "rule": "options_give_the_look",
    "number": 2,
    "check": "views",
    "message": "State is an attribute, not a class",
    "severity": "error"
  },
  {
    "id": "focus_restated",
    "rule": "options_give_the_look",
    "number": 2,
    "check": "views",
    "message": "Focus is the kit's halo: don't restate or remove its outline",
    "severity": "error"
  },
  {
    "id": "restyle",
    "rule": "options_give_the_look",
    "number": 2,
    "check": "views",
    "message": "Restyle through variables",
    "severity": "error"
  },
  {
    "id": "restated_token",
    "rule": "options_give_the_look",
    "number": 2,
    "check": "views",
    "message": "A variable the kit already sets to that value is not restated",
    "severity": "error"
  },
  {
    "id": "wrapped_data",
    "rule": "options_give_the_look",
    "number": 2,
    "check": "views",
    "message": "data: places the outer element; input_attributes: reaches the control",
    "severity": "error"
  },
  {
    "id": "unpublished",
    "rule": "published_names",
    "number": 3,
    "check": "views",
    "message": "Only published names",
    "severity": "error"
  },
  {
    "id": "private_variable",
    "rule": "published_names",
    "number": 3,
    "check": "views",
    "message": "--_lc-* is private",
    "severity": "error"
  },
  {
    "id": "stale_selector",
    "rule": "published_names",
    "number": 3,
    "check": "views",
    "message": "A script selects a class no markup renders",
    "severity": "error"
  },
  {
    "id": "hand_wired",
    "rule": "kit_behaviour",
    "number": 4,
    "check": "views",
    "message": "The kit wires its own behaviour",
    "severity": "error"
  },
  {
    "id": "rebuilt",
    "rule": "kit_behaviour",
    "number": 4,
    "check": "views",
    "message": "The kit already has this behaviour",
    "severity": "warning"
  },
  {
    "id": "own_viewport",
    "rule": "kit_behaviour",
    "number": 4,
    "check": "views",
    "message": "Read a breakpoint and reduced motion from the kit's viewport helper",
    "severity": "error"
  },
  {
    "id": "page_event",
    "rule": "kit_behaviour",
    "number": 4,
    "check": "views",
    "message": "A page's lifecycle is lc:arrive and lc:leave, not the host's own events",
    "severity": "error"
  },
  {
    "id": "hidden_class",
    "rule": "hide_with_hidden",
    "number": 5,
    "check": "views",
    "message": "Hide with the hidden attribute",
    "severity": "error"
  },
  {
    "id": "img_alt",
    "rule": "web_rules",
    "number": 6,
    "check": "views",
    "message": "An image without alt",
    "severity": "error"
  },
  {
    "id": "img_size",
    "rule": "web_rules",
    "number": 6,
    "check": "views",
    "message": "An image without dimensions",
    "severity": "error"
  },
  {
    "id": "html_lang",
    "rule": "web_rules",
    "number": 6,
    "check": "views",
    "message": "<html> has no lang",
    "severity": "error"
  },
  {
    "id": "lazy_priority",
    "rule": "web_rules",
    "number": 6,
    "check": "views",
    "message": "loading=lazy with fetchpriority=high",
    "severity": "error"
  },
  {
    "id": "unlabelled",
    "rule": "web_rules",
    "number": 6,
    "check": "views",
    "message": "A form control without a label",
    "severity": "error"
  },
  {
    "id": "placeholder_label",
    "rule": "web_rules",
    "number": 6,
    "check": "views",
    "message": "A placeholder as the only label",
    "severity": "error"
  },
  {
    "id": "input_type",
    "rule": "web_rules",
    "number": 6,
    "check": "views",
    "message": "An input without type",
    "severity": "error"
  },
  {
    "id": "autocomplete",
    "rule": "web_rules",
    "number": 6,
    "check": "views",
    "message": "A personal field without autocomplete",
    "severity": "error"
  },
  {
    "id": "unnamed_icon",
    "rule": "web_rules",
    "number": 6,
    "check": "views",
    "message": "An icon-only button or link without a name",
    "severity": "error"
  },
  {
    "id": "viewport_zoom",
    "rule": "web_rules",
    "number": 6,
    "check": "views",
    "message": "A viewport that stops zooming",
    "severity": "error"
  },
  {
    "id": "paste_blocked",
    "rule": "web_rules",
    "number": 6,
    "check": "views",
    "message": "Paste blocked",
    "severity": "error"
  },
  {
    "id": "tabindex",
    "rule": "web_rules",
    "number": 6,
    "check": "views",
    "message": "tabindex above 0",
    "severity": "error"
  },
  {
    "id": "focus_clearance",
    "rule": "web_rules",
    "number": 6,
    "check": "views",
    "message": "A clipping container can cut off keyboard focus",
    "severity": "warning"
  },
  {
    "id": "transition_all",
    "rule": "web_rules",
    "number": 6,
    "check": "views",
    "message": "transition: all",
    "severity": "error"
  },
  {
    "id": "unload",
    "rule": "web_rules",
    "number": 6,
    "check": "views",
    "message": "An unload listener",
    "severity": "error"
  },
  {
    "id": "no_store",
    "rule": "web_rules",
    "number": 6,
    "check": "views",
    "message": "Cache-Control: no-store on a page",
    "severity": "error"
  },
  {
    "id": "unkeyed",
    "rule": "keep_pages_fast",
    "number": 7,
    "check": "stylesheet",
    "message": "A rule with no class, id, attribute or element to file it under",
    "severity": "error"
  },
  {
    "id": "root_has",
    "rule": "keep_pages_fast",
    "number": 7,
    "check": "stylesheet",
    "message": "A :has() on the root that searches the page",
    "severity": "error"
  },
  {
    "id": "universal_has",
    "rule": "keep_pages_fast",
    "number": 7,
    "check": "stylesheet",
    "message": "Every element under or beside a :has()",
    "severity": "error"
  },
  {
    "id": "has_target",
    "rule": "keep_pages_fast",
    "number": 7,
    "check": "stylesheet",
    "message": "A bare element or attribute after a :has() on another element",
    "severity": "error"
  },
  {
    "id": "busy_ancestor",
    "rule": "keep_pages_fast",
    "number": 7,
    "check": "stylesheet",
    "message": "Every element inside an [aria-busy]",
    "severity": "error"
  },
  {
    "id": "long_duration",
    "rule": "keep_motion_to_the_guide",
    "number": 8,
    "check": "motion",
    "message": "A transition or animation over 400 ms",
    "severity": "error"
  },
  {
    "id": "literal_duration",
    "rule": "keep_motion_to_the_guide",
    "number": 8,
    "check": "motion",
    "message": "A duration written as a number, where a token goes",
    "severity": "error"
  },
  {
    "id": "hover_fade_in",
    "rule": "keep_motion_to_the_guide",
    "number": 8,
    "check": "motion",
    "message": "A hover or press fill that fades in",
    "severity": "error"
  },
  {
    "id": "linear",
    "rule": "keep_motion_to_the_guide",
    "number": 8,
    "check": "motion",
    "message": "linear on a transition, or an animation that doesn't loop",
    "severity": "error"
  },
  {
    "id": "ease_in",
    "rule": "keep_motion_to_the_guide",
    "number": 8,
    "check": "motion",
    "message": "ease-in on an enter",
    "severity": "error"
  },
  {
    "id": "reduced_motion",
    "rule": "keep_motion_to_the_guide",
    "number": 8,
    "check": "motion",
    "message": "A moving keyframe or transition without a reduced motion guard",
    "severity": "error"
  },
  {
    "id": "forced_duration",
    "rule": "keep_motion_to_the_guide",
    "number": 8,
    "check": "motion",
    "message": "A 1ms duration with !important",
    "severity": "error"
  },
  {
    "id": "guessed_cap",
    "rule": "keep_motion_to_the_guide",
    "number": 8,
    "check": "motion",
    "message": "max-height animated to a length",
    "severity": "error"
  },
  {
    "id": "morph_without_id",
    "rule": "keep_motion_to_the_guide",
    "number": 8,
    "check": "views",
    "message": "A row that animates through a morph has an id, so the morph can tell which row was added or removed",
    "severity": "error"
  }
] as const

/** The rules' wording and the checks that hold each on this host (packages/ui/rules.json with the findings listed). */
export const RULE_TEXTS: readonly { id: string; text: string; checks: readonly string[] }[] = [
  {
    "id": "helper_first",
    "text": "Write an `lc-*` class by hand only on an element no component renders. A stack, disclosure, tab list, dialog and popover are components.",
    "checks": [
      "lc-check"
    ]
  },
  {
    "id": "options_give_the_look",
    "text": "A look is `variant`, a colour role `tone`, a scale `size`, and a state its ARIA name. `class` places the element (width, margin, flex or grid), and spacing uses the kit's named steps (`gap-related`, `p-inset`). State is an attribute, not a class, and focus is the kit's halo. `--lc-*` variables restyle. Don't set properties on `.lc-*` or `data-slot` selectors, and don't reach into a part with an arbitrary variant. When no option fits, ask the kit for one.",
    "checks": [
      "lc-check"
    ]
  },
  {
    "id": "published_names",
    "text": "Use the names in the installed version's contract (`/contract.json`). `--_lc-*` variables are private. A script selects only classes the markup renders.",
    "checks": [
      "lc-check"
    ]
  },
  {
    "id": "kit_behaviour",
    "text": "Don't write `data-controller=\"lc-…\"`. A dialog opens with `data-lc-dialog-open=\"<id>\"` or `openDialog` and closes with `data-lc-dialog-close`; code reaches a menu or popover with `panelFor(element)`. Share, clipboard, theme, toasts, autosubmit, in-view, polling and the viewport helper (breakpoints, reduced motion) are the kit's. Set a page up on `lc:arrive` and tear it down on `lc:leave`, not on the host's page events.",
    "checks": [
      "lc-check"
    ]
  },
  {
    "id": "hide_with_hidden",
    "text": "Kit controls are `inline-flex`, which overrides the `hidden` class and an inline `display: none`. Hiding at a breakpoint is fine (`hidden sm:inline-flex`).",
    "checks": [
      "lc-check"
    ]
  },
  {
    "id": "web_rules",
    "text": "From WCAG, the HTML spec and Vercel's Web Interface Guidelines: images with `alt` and dimensions, `<html lang>`, no `loading=\"lazy\"` on the first image, labelled inputs, a label beyond the placeholder, a `type` on every input, `autocomplete` on personal fields, named icon buttons, zoom allowed, paste allowed, no `tabindex` above 0, leave room for focus rings in scroll containers, no `transition-all`, no `unload` listener and no `Cache-Control: no-store` on HTML.",
    "checks": [
      "lc-check"
    ]
  },
  {
    "id": "keep_pages_fast",
    "text": "Give taps feedback within 100 ms. Keep navigation prompt and pages steady. Check cold-load budgets and key interactions.",
    "checks": [
      "lc-check",
      "assertPage"
    ]
  },
  {
    "id": "keep_motion_to_the_guide",
    "text": "A hover or press fill is instant in and fades out. Use the kit’s duration and easing tokens. Under reduced motion, settle movement immediately.",
    "checks": [
      "lc-check"
    ]
  },
  {
    "id": "compose_for_the_task",
    "text": "Give each action, label, status and surface a job. Review real content at phone and desktop widths, including 320 CSS px, using the installed guide.",
    "checks": []
  }
]

/** The look families a utility on a kit component's class sets, with the options that give each. */
export const LOOK_ROWS: readonly { utility: string; family: string; says: string; options: readonly string[] }[] = [
  {
    "utility": "^(?:inset-|drop-|text-)?shadow(?:-|$)",
    "family": "shadow",
    "says": "a shadow",
    "options": [
      "variant"
    ]
  },
  {
    "utility": "^(?:size|h|min-h|max-h)-(?!(?:full|auto|0|fit|min|max|screen|[sdl]?vh|px)$)",
    "family": "size",
    "says": "its size or height",
    "options": [
      "size"
    ]
  },
  {
    "utility": "^p[xytrblse]?-",
    "family": "padding",
    "says": "its padding",
    "options": [
      "padding",
      "size"
    ]
  },
  {
    "utility": "^rounded(?:-|$)",
    "family": "radius",
    "says": "its corners",
    "options": [
      "shape"
    ]
  },
  {
    "utility": "^(?:border|divide|ring|outline)(?:-|$)",
    "family": "border",
    "says": "a border",
    "options": [
      "variant",
      "tone"
    ]
  },
  {
    "utility": "^text-(?!(?:left|center|right|justify|start|end|wrap|nowrap|balance|pretty|ellipsis|clip)$)",
    "family": "text",
    "says": "its font size or colour",
    "options": [
      "size",
      "tone",
      "variant"
    ]
  },
  {
    "utility": "^(?:bg|fill|stroke|from|via|to|caret|accent|decoration)-",
    "family": "colour",
    "says": "its colour",
    "options": [
      "variant",
      "tone"
    ]
  }
]

/** The controllers a breaking release removed, with what does their work now. */
export const REMOVED_CONTROLLER_TEXTS: Readonly<Record<string, string>> = {
  "lc-dialog": "render <LcDialog>, <LcSheet> or <LcPickerPanel>, which data-lc-dialog-open=\"<id>\" on any element opens and data-lc-dialog-close in it closes (the lc-dialog controller was removed in 0.24.0)",
  "lc-menu": "mark the element data-lc-menu, which the kit runs from the document, and reach the menu with panelFor(element) from @lostcoords/ui/hosts/htmx's helpers (the lc-menu controller was removed in 0.24.0)",
  "lc-popover": "mark the element data-lc-popover, which the kit runs from the document, and reach the popover with panelFor(element) (the lc-popover controller was removed in 0.24.0)"
}

/** What stands where a menu or popover action was, with {identifier} for the controller's name. */
export const PANEL_ACTION_TEXTS: Readonly<Record<string, string>> = {
  "close": "close it with data-{identifier}-close on the element",
  "toggleFromRow": "mark the row data-lc-popover-row",
  "toggle": "give the button aria-controls naming the panel, or the attributes lcMenuTriggerAttributes and lcPopoverTriggerAttributes write"
}

/** The kit's named spacing steps, by the integer a number stands for. */
export const SPACING_STEPS: Readonly<Record<string, string>> = {
  "1": "tight",
  "2": "related",
  "3": "heading",
  "4": "content",
  "5": "inset",
  "6": "group"
}
