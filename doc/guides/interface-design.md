# Interface design

Build the screen around what someone came to do. Use the same guidance before you write the markup and when you review the result.

## Start with the task

Identify the person, their first decision and what they need to see. Find an adjacent screen that already handles a similar task. Use the app’s names, type, spacing and colours. Start with believable data, including a long name and a missing value.

Find the part of the page that deserves the most attention. On a product page that may be a worked example or a live demo. In an expense list it may be the amounts and who paid. Design that part first.

For a new screen or a substantial redesign, write a short brief before changing the markup. Name the audience, their task, the primary action, the adjacent screen you would reuse, and the content that should stand out. Describe how the app’s palette, type and layout serve this task. If the same plan would fit an unrelated product, revise it around the real content and the app’s own patterns.

## Compose the screen

- Use the heading to name the section. Give a group a separate label when it adds information. Write labels in the app’s usual case and number steps when they have a real order.
- Group comparable records in a list or table. Use type, spacing and dividers to show the reading order. Give independent content its own card when that boundary helps someone use it.
- Name actions with plain verbs and keep the words consistent through confirmation and failure. Use an empty state to show an available action. Show a badge, busy indicator or progress bar when it represents a real state. Read each string for internal terminology, generic marketing claims and hints that repeat nearby controls. Keep implementation details when they affect a person’s decision. For public copy, verify factual claims against their sources and review each language in the app’s voice. When visible text announces loading, use a decorative spinner with `label: nil` in Rails or `label={null}` in TSX.
- Use the kit’s solid surfaces for everyday controls. Reserve images, glass and gradients for meaningful uses such as a product reference photo, controls over media or a fill that conveys a value. Use icons where the glyph helps and give icon-only controls an accessible name.

See the [page rhythm example](https://ui.lostcoords.com/components/foundations#examples) for a section with a primary action and a list of comparable amounts.

## Polish the details

- The kit balances headings and improves wrapping in reading paragraphs. Check the actual line breaks with the app’s fonts and languages. Choose font smoothing with the app’s type on the target platform.
- Use tabular numerals for comparable and changing values and align amounts to the end of the column. Allow room where a value can gain a digit. The kit already uses tabular numerals in roles such as counts and progress.
- Where the kit owns both nested edges, derive the inner corner from the outer radius and the inset. Align glyphs by how they appear at the rendered size. Use shadows to communicate elevation and keep visible structure, state and focus boundaries. Give a photo an outline when it needs an edge against its surface.
- Pair icon movement with meaningful state. Keep the result clear when movement is reduced. Use interruptible transitions for actions and short exits. Reserve staggered entrances for a sequence that helps people follow the screen. Follow the kit’s [motion guide](https://ui.lostcoords.com/motion).

## Check the result

- Review the screen at 320 CSS pixels and a representative desktop width. Use long names, realistic amounts and the longest labels in the supported languages. Compare both themes when presentation is shared. Check whether the heading, first action and state have the intended order of attention.
- At narrow widths, check for sideways page scrolling, clipped text, awkward word breaks and controls that cover other content. Read wrapped copy in context and check that labels fit inside their controls. Review both sides of any breakpoint the change affects.
- For a redesign, compare before and after at the same viewport and state. For a new screen, compare the result with the brief and the adjacent screen. Check for repeated card grids, redundant headings or labels, and text emphasis that draws attention away from the task. Give each gradient, shadow, badge and animation a specific role in hierarchy, feedback or state.
- Open the relevant empty, populated, pending and error states. Walk the keyboard path, reverse an interaction while it is running, and repeat with reduced motion where applicable. Check the resulting focus, value and position of persistent controls.
- Take a screenshot for hierarchy, wrapping and optical alignment. Wait for fonts to load before measuring text. Use a browser assertion for facts such as a label overflowing its control, moving controls or a lost focus target. Report each finding with the affected state and the evidence.

Further reading includes [LLM UI Smells](https://gist.github.com/birep/bb865b2799d3f86d55fde62d7911afbb), [Anthropic’s frontend design skill](https://github.com/anthropics/skills/tree/main/skills/frontend-design), and [Details that make interfaces feel better](https://jakub.kr/writing/details-that-make-interfaces-feel-better).

Online: https://ui.lostcoords.com/interface-design
