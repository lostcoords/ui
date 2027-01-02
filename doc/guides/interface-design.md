# Interface design

The kit supplies controls that work. How the app looks, reads and moves is open.

## The look is yours

Colour, type, illustration, icons you draw, photography, texture, depth, gradients, blend modes, SVG filters, canvas, shaders and motion of any length all work alongside the kit. Product-specific pieces are your own HTML, CSS and components, and every layout helper is optional.

The best screens have something only this product could have, and it usually comes from the product’s own subject, materials or data. A tide table might let the water rise and fall down the page. A bakery’s stock list might empty its trays as the day goes on.

## Skip the stock look

These turn up in every generated page. Use one only when the product gives you a reason.

- Category eyebrows above headings
- Purple gradients
- Coloured stripes down the side of cards
- Beige paper with a display serif
- Lines between every row and section

## Restyle the kit

- A control’s options, `--lc-*` variables and classes on its documented root can change it as far as you like. Private parts, focus indicators and keyboard behaviour belong to the control.
- A hint of the brand colour in `--card`, `--muted`, `--accent` and `--border` makes the kit’s surfaces belong to the app. The [theming guide](https://ui.lostcoords.com/theming) lists every variable.
- The [motion guide](https://ui.lostcoords.com/motion) gives the timings the kit’s own controls use.
- When visible text announces loading, `label: nil` in Rails or `label={null}` in TSX makes the spinner decorative.

## Filters and choices

Checkboxes take several form values, radios take one, and a toggle is an independent on/off action. Links suit a filter that changes the address. A toggle group with buttons or radios selects one value at a time, even when it looks like a row of pills.

The kit shows selection with a solid fill and a check. The control state draws the check, so the next option stays still.

## Before it ships

A design can look like anything as long as everyone can use it. Look for what breaks:

- The longest name, a missing image, an empty list and a failed action, on a desktop and on a short phone such as 320 × 568 CSS pixels.
- Text and controls that are hard to read on a photo, an overlay or the other theme, and a status told by colour alone. WCAG gives the ratios for [text](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) and for [controls and meaningful graphics](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html).
- The keyboard path. Escape closes only the top layer, and focus returns to what opened it.
- Movement that carries on with reduced motion.
- A header that jumps between two pages that share a frame, which `assert_lc_shared_layout` or `assertSharedLayout` measures.

Online: https://ui.lostcoords.com/interface-design
