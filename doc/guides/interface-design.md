# Interface design

The app owns how it looks. The kit gives its controls dependable behaviour and stays out of the way of the design.

## Find the idea

For a new screen or a redesign, write a short brief before opening the component catalogue. Who is here? What should they see first, and what do they do next? What should they remember?

Then look for one visual idea that could only belong to this product. Its subject, materials and data are the best source. A tool for keeping in touch might draw contacts on a field that runs from warm to cold. A travel log might print each visit as a stamp. The strongest ideas tell people something while they look good.

- **Use the whole palette of the web.** Colour, illustration, icons, photography, type, texture, depth, gradients, blend modes, SVG filters, canvas, shaders and motion are all available. Draw what the product needs, including its own icons.
- **Put the boldness where it counts.** One idea carried through properly is stronger than an effect on every element.
- **Keep what people already like.** In a redesign, name what the current screen does better and carry it over.
- **Skip the stock look.** Category eyebrows above headings, coloured stripes down the side of cards, and beige paper with a display serif turn up in every generated page. Use one only when the product gives you a reason.

Sketch in plain HTML and CSS. When the direction is open, make two or three sketches that differ in composition, and compare them with real content.

## Show what matters

- **Let form carry facts.** An icon, a colour or a shape is read before a sentence is. Use them for the facts people decide on, with a word or an accessible name beside them.
- **Group with space first.** Use the smallest gap within a phrase, a larger one between facts and the largest between groups. Then use colour, shape or a surface. A divider is a last resort, for a long table where the eye slips between rows.
- **Lead with the name.** Start a row with what sets it apart, and title a sheet with its record.
- **Line up what people compare.** Align amounts, dates and states down the page.
- **Keep actions where people left them.** A filter, an error or a shorter label shouldn’t move the button someone is about to press.

## Try the full screen

Render the whole viewport early, with navigation and enough real records to scroll. Include the longest name, a missing image, an empty list and a failed action. Look away and back. What catches your eye, and is it the right thing?

On a phone, 16 px for primary text and at the edges, 8 to 12 px within a group and 24 to 32 px between sections are safe starting values. Aim for 44 px tap targets, and keep the main action in reach when the keyboard opens.

## Build it with the kit

Keep the chosen design and fit the kit to it. Product-specific pieces are your own HTML, CSS and components. Every layout helper is optional.

- Use the kit’s controls for shared interactions. They bring accessible names, focus, selection, validation and pending states.
- Restyle a control as far as you like through its options, `--lc-*` variables and classes on its documented root. Leave private parts, focus indicators and keyboard behaviour to the control.
- For confirmation within the same task, keep the identifying facts visible and offer review and a Back action in the same dialog.
- Name actions with plain verbs, and keep the same wording through confirmation, failure and recovery. When visible text announces loading, make the spinner decorative with `label: nil` in Rails or `label={null}` in TSX.
- For a new interaction, start with native semantics and test the keyboard path, cancellation and recovery. The [motion guide](https://ui.lostcoords.com/motion) covers movement.
- When two pages share a frame, compare their header edges across the visit with `assert_lc_shared_layout` or `assertSharedLayout`.

## Filters and choices

Choose the interaction first. Use checkboxes for several form values, radios for one and a toggle for an independent on/off action. Use links when a filter changes the address. A toggle group with buttons or radios selects one value at a time, even when it looks like a row of pills.

The kit shows selection with a solid fill and a check. Let the control state draw the check, so the next option stays still. Try the longest translation at phone width. Let filters wrap when people need to see the whole set, and use a scrolling row for shortcuts.

## Light and dark

Test labels, icons, focus and selection on the surfaces where they appear, including photos, overlays and sticky headers. Pair colour with text, an icon or a shape for status. Theme the neutrals along with the accent: a hint of the brand colour in `--card`, `--muted`, `--accent` and `--border` makes the kit’s surfaces belong to the app.

[Text contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) · [Contrast for controls and meaningful graphics](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)

## Review

1. **Compare.** Put before and after side by side with the same data, size and theme, on a desktop and on a short phone such as 320 × 568 CSS pixels. Is it better everywhere? Take back anything the old screen still does better.
2. **Judge it cold.** Ask someone who hasn’t seen it what they notice first and where they would act. Ask whether it could belong to any other product.
3. **Use it.** Go through the task with a pointer, a keyboard and reduced motion. Open each overlay, make an action fail and recover. Escape closes only the top layer, and focus returns to what opened it.
4. **Fix and look again.** Add a browser assertion for anything that can be measured.

Online: https://ui.lostcoords.com/interface-design
