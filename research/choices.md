# Choosing a filter style for a crowded screen

30 December 2026 · LCUI-237 · [Current guidance](../doc/guides/interface-design.md)

**Give available choices a quiet edge and selected text choices a solid fill and a check.**
Keep the background of an available choice the same as the surface underneath it. This lets
people scan the labels first. The edge shows where one target ends and another begins, even
when the choices wrap. Reserve a tinted fill for secondary actions or a deliberately filled toggle.

![The same controls at 390 pixels. In each theme the original kit is on the left and the new default on the right.](choices/kit.png)

The screenshots below record a design comparison, with measurements of the rendered layout. We
didn't run a usability study. Revisit the edge if people mistake the choices for static tags.
If descriptions or long translations are common, compare ordinary checkbox rows again.

## What we tried

We tested the same 19 filters from sagyocafe in Japanese and English. Each strip reads left
to right, with the chosen treatment second.

1. **Field border.** Easy to see a single control. Repeating that edge 19 times made the
   outlines compete with the headings.
2. **Quiet border, solid selection.** The active filters stood out in both themes and the
   labels kept their space.
3. **Tinted selection.** A lower contrast between active and inactive choices made scanning
   a group harder, particularly on the dark surface.
4. **Tinted resting fill.** A wash of colour behind every choice made the group look busy
   again, even with the border reduced.
5. **Checkbox rows.** Clear reading order and space for explanations. For short labels, the
   extra scrolling pushed later questions much farther down the sheet.

![Japanese filters on a light surface with the five treatments described above.](choices/filters.png)

![English filters on a dark surface, in the same order.](choices/filters-dark.png)

At 390 CSS pixels, the same set of filters occupied the following space in the app.
The trials also varied padding, so the heights measure the whole layout. A border alone
doesn't explain the difference.

| Treatment | Japanese | English |
| --- | ---: | ---: |
| Quiet edge with solid selection | 10 rows, 767 px | 12 rows, 857 px |
| Checkbox rows | 13 rows, 899 px | 19 rows, 1,157 px |

Rows cost about 35% more height in English. In a separate padding trial, 4 px more on
each side of a pill added a whole row in Japanese, taking the group to 815 px.
Keep short labels compact and let the exceptional long label grow vertically.

## What changed in the kit

**One presentation for three kinds of state.** Use a checkbox chip for each independent
form value, a radio group for one choice, and a pressed button for a toggle.
When changing a filter is navigation, keep the destination on the link. A URL and an
applied-filter summary belong to the app, which knows what a visitor can share and undo.

**Stable geometry.** In a separate kit fixture at 320 CSS pixels, a long button was
299 px wide in a 280 px column. Selecting it increased the width to 304 px. With wrapping
and space for the check taken from the padding it fits at 280 px in both states.
The button grows from 40 to 50 px tall to hold the text. Toggling it leaves its neighbours
in place. Groups that explicitly scroll horizontally still use one line.

![At 320 pixels in dark mode, the old control runs to the screen edge on the left. On the right screen the full selected label fits, and keyboard focus stays visible on Work tables.](choices/phone.png)

**More than colour.** An existing icon or avatar occupies the leading space. Text-only
choices get a check when selected. Disabled labels ignore hover and press. Increased contrast
strengthens the boundary. In forced colours we found that the computed text colour could
be correct while the selected label painted as a blank rectangle. Keeping the system
highlight pair together on the label fixed it. Check the screenshot as well as the CSS.

![Forced colours before and after. Ramen and Sushi were blank rectangles in the original selected state.](choices/forced.png)

## Where to make the next change

- [Toggle options](../spec/components/toggle.yml) declare the default for both renderers.
  Use `variant: :filled` in Rails or `variant="filled"` in TSX to request a resting tint.
  The `--lc-pill-bg` token supplies the hover fill of outlined choices and the resting fill
  of filled ones. A secondary action still uses its own button variant.
- [Toggle CSS](../packages/ui/css/components/toggle.css) styles the shared root. The native
  control or ARIA state drives the presentation. [Group layout](../packages/ui/css/components/toggle-group.css)
  owns wrapping and scrolling. Keep the selection mark out of application templates.
- When adopting this version, check for local border, fill, checkmark and padding overrides.
  Remove them together where the control now does the job. Keep product-specific counts,
  map shadows, persistence and destinations. Check avatars, flags and custom icons before
  deleting a local exception.
- After a spec change, run `bin/spec`. The narrow browser checks are
  `bin/browser-test --project=chromium mobile_defaults.spec.js forced_colors.spec.js`.
  Compare the longest labels in a narrow column before and after selection, then try
  keyboard focus, hover, disabled input, increased contrast and forced colours.

## References and how we used them

- [shadcn/ui Toggle Group](https://ui.shadcn.com/docs/components/base/toggle-group)
  separates spacing from outline style. [Material chips](https://m3.material.io/components/chips/guidelines)
  and the [Android FilterChip example](https://developer.android.com/develop/ui/compose/components/chip)
  informed the leading check on selection. The stable width is our implementation choice.
- [Carbon tags](https://www.carbondesignsystem.com/building-blocks/core/components/tag/guidelines)
  use a border to distinguish selectable tags. [Spectrum action groups](https://spectrum.adobe.com/web/rsp/components/action-group)
  show the importance of alignment for quiet controls. Our wrapped, uneven labels benefit
  from a visible edge. [Fluent buttons](https://fluent2.microsoft.design/components/web/react/core/button/usage)
  and [layout](https://fluent2.microsoft.design/layout) guided the quieter hierarchy and spacing.
- [Visa chips](https://design.visa.com/components/chips/usage/) informed label reflow.
  [GOV.UK checkboxes](https://design-system.service.gov.uk/components/checkboxes/) provided a
  comparison for longer choices. Japan’s Digital Agency distinguishes
  [removable chip tags](https://design.digital.go.jp/dads/components/chip-tag/) from
  [read-only chip labels](https://design.digital.go.jp/dads/components/chip-label/).
- [Primer filtering](https://primer.style/product/scenario-patterns/filter/) informed shareable
  filter state. [Baymard’s applied-filter research](https://baymard.com/research-articles/how-to-design-applied-filters)
  supports making active filters visible in shopping interfaces. Neither prescribes a stroke
  weight for this app.
- [WCAG 2.2 on non-text contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html#boundaries)
  requires 3:1 for visual information needed to identify a control or its state. A quiet edge
  works only where the label and context already identify the control. If the edge itself
  is needed, give it sufficient contrast in the default theme. [Text contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)
  is checked separately at 4.5:1 for ordinary text.
