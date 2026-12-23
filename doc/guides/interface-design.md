# Interface design

Build the screen around what someone came to do. Use the same guidance before you write the markup and when you review the result.

## Start with the task

Identify the person, their first decision and what they need to see. Open a screen with a similar task and follow the route a person takes into or out of this one. Trace their shared layout and components. Reuse the app’s names, page width, spacing, type, colours and interaction states. Start with believable data, including a long name and a missing value.

Find the part of the page that deserves the most attention. On a product page that may be a worked example or a live demo. In an expense list it may be the amounts and who paid. Design that part first.

For a new screen or a substantial redesign, write a short brief before changing the markup. Name the audience, their task, the primary action, the reference screens and the patterns you would reuse, and the content that should stand out. Describe how the app’s palette, type and layout serve this task. If the same plan would fit an unrelated product, revise it around the real content and the app’s own patterns.

## Design related pages together

For a new app, build a directory and its detail view together. Choose the shared frame, title hierarchy and feedback for opening an item before styling either screen. Include both in the [development gallery](https://ui.lostcoords.com/agents#gallery). Use real app partials with sample data, including a long title and a missing image.

Use `lc_page` or `LcPage` once, in place of a page container. Put a `header` directly inside for the full-width title and actions. The four layouts share page width, safe-area gutters and top spacing.

- `directory` stacks filters and results across the frame.
- `article` centres the reading column below the header.
- `settings` keeps forms on the starting edge at the form measure.
- `dashboard` fits as many panels as the available width allows. Give each panel its own element.

Give a heading a `typeface` independently of its level and size. Set `--lc-font-functional` for everyday headings, `--lc-font-expressive` for feature titles and `--lc-font-brand` for the wordmark. Both special roles fall back to the functional face. Check the longest title in every supported script.

Pick one feedback treatment for the same action across cards and rows. Use `lc-feedback-quiet` to emphasise the linked title, `lc-feedback-standard` to fill the surface or `lc-feedback-elevated` to add depth. Verify that an adjacent edit button acts independently.

Capture the same viewport and theme on each route. With `assert_lc_shared_layout` or `assertSharedLayout`, compare the header edges across the visit. Add this check to a browser test for a real journey between two pages that share a frame. Measure the shared frame even when one page has a narrower reading column. Record which screens you reviewed, any intentional differences and the reason for a proposed change to the wider pattern.

## Compose the screen

- Try removing the eyebrow (the small label above a heading). If the reader still knows where they are and what to do, leave it out. Skip decorative labels and translations that repeat the heading.
- Name the page once. If the app header already names it, skip the duplicate title in the content. Check a direct visit on a phone. Keep a visible title where it helps people get their bearings, and preserve a logical heading hierarchy for screen readers.
- Give a group a separate label when it adds information. Write labels in the app’s usual case and number steps when they have a real order.
- Group comparable records in a list or table. Use type, spacing and dividers to show the reading order. Give independent content its own card when that boundary helps someone use it.
- A photo or illustration at the top of a card or dialog can run edge to edge. Let the container clip the corners and keep the text and actions inset. If a close button sits over the image, check each crop for a quiet spot with enough contrast and room for the full tap target.
- Name actions with plain verbs and keep the words consistent through confirmation and failure. Use an empty state to show an available action. Show a badge, busy indicator or progress bar when it represents a real state. Read each string for internal terminology, generic marketing claims and hints that repeat nearby controls. Keep implementation details when they affect a person’s decision. For public copy, verify factual claims against their sources and review each language in the app’s voice. When visible text announces loading, use a decorative spinner with `label: nil` in Rails or `label={null}` in TSX.
- Use the kit’s solid surfaces for everyday controls. Reserve images, glass and gradients for meaningful uses such as a product reference photo, controls over media or a fill that conveys a value. Use icons where the glyph helps and give icon-only controls an accessible name.

See the [page rhythm example](https://ui.lostcoords.com/components/foundations#examples) for a section with a primary action and a list of comparable amounts.

## Mobile app defaults

- Use the compact heading for a section that shares its row with controls. It starts at 20 px bold with 26 px leading. Use the standard 22 px heading for a section with room to stand on its own. Keep semantic heading levels in order regardless of size.
- Start with 16 px for row titles and values, 14 px for dates and control labels, and 12–13 px for supplementary details. Keep the information people compare, such as amounts, aligned at the same edge. Give long values room to grow and test them in the app’s fonts.
- Use 16 px along phone edges, 8–12 px between items that belong together, and 24–32 px between distinct sections. Keep list rows visually quiet so the page’s main value or action has space around it.
- Keep 44 px tap targets for frequent standalone phone controls. A pill can look smaller within its target. Check adjacent targets for overlap, especially in a segmented control. When a header runs out of room, move the whole switch or filter group to another row and keep the section’s main action next to its title.
- Use continuous corners for rectangular cards, fields, and panels, concentric corners for segmented controls, capsules for short text actions, and circles for avatars and round icon buttons. The kit uses CSS squircles on supported browsers and rounded corners elsewhere. Apply the shape to the element that paints the fill and any child that paints over its edges. Use the same shape roles in a native companion app.
- In a scrolling sheet, keep its title, close action and primary action within reach. At larger text sizes, let the middle of the sheet scroll before squeezing its controls. When the current role cannot change a setting, show the current value and any step available to unlock it.
- Keep a visible field label when a value leaves the field’s purpose ambiguous. A clearly identified field in a group can use its own accessible label and a short example prompt. Measure placeholder contrast against the field fill, and check that focus still reaches the control after the prompt is replaced.

[CSS corner shapes and browser support](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/corner-shape) · [Apple typography and Dynamic Type](https://developer.apple.com/design/human-interface-guidelines/typography)

## Light and dark surfaces

- Give the page, grouped content, and controls distinct roles. A card groups information. A subtle fill identifies an available action. Use the accent action color for the main task and semantic colors for outcomes and warnings.
- Never use a colored stripe along one edge of a card, row, or badge. Keep borders even on all sides. Show categories and statuses with a label, and put any color on the label, its icon, or the whole badge.
- On the same surface, secondary buttons, icon buttons, chips, and filled selects share a resting fill. They use `--accent` on the page and `--secondary` on a tinted card, row, or overlay. A segmented track uses a translucent ink wash so the moving selection stays distinct.
- Choose dark-mode colors by role. Separate the page, cards, controls, and overlays with their own contrast steps. Check enabled labels, placeholders, icons, selection, focus, and required field edges over the surface they are actually drawn on. Use stronger label ink when a muted token has insufficient contrast.
- When upgrading a custom theme, set `--accent` for subtle page controls and `--secondary` for controls on filled surfaces. Set `--lc-pill-bg` on a surface to share a different resting fill there. Check the text and focus colours against both fills.

[Text contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) · [Contrast for controls and meaningful graphics](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)

## Polish the details

- The kit balances headings and improves wrapping in reading paragraphs. Check the actual line breaks with the app’s fonts and languages. Choose font smoothing with the app’s type on the target platform.
- Use tabular numerals for comparable and changing values and align amounts to the end of the column. Allow room where a value can gain a digit. The kit already uses tabular numerals in roles such as counts and progress.
- Where the kit owns both nested edges, derive the inner corner from the outer radius and the inset. Align glyphs by how they appear at the rendered size. Use shadows to communicate elevation and keep visible structure, state and focus boundaries. Give a photo an outline when it needs an edge against its surface.
- Pair icon movement with meaningful state. Keep the result clear when movement is reduced. Use interruptible transitions for actions and short exits. Reserve staggered entrances for a sequence that helps people follow the screen. Follow the kit’s [motion guide](https://ui.lostcoords.com/motion).

## Check the result

- Review the screen at 320 CSS pixels and a representative desktop width. Use long names, realistic amounts and the longest labels in the supported languages. Compare both themes when presentation is shared. Check whether the heading, first action and state have the intended order of attention.
- At narrow widths, check for sideways page scrolling, clipped text, awkward word breaks and controls that cover other content. Read wrapped copy in context and check that labels fit inside their controls. Review both sides of any breakpoint the change affects.
- Compare the result side by side with the reference screens. Navigate between them and watch for shifts in page edges, headings and controls. For a redesign, also compare before and after with the same data, viewport and state. Check for repeated card grids, redundant headings or labels, and text emphasis that draws attention away from the task. Give each gradient, shadow, badge and animation a specific role in hierarchy, feedback or state.
- Explain departures from a shared pattern by the user need they serve. If a change would help other screens, name them and show what improves and what it costs. Update the shared pattern and its uses together when in scope. Otherwise keep the existing pattern and propose the wider change as a follow-up.
- Check corners on the elements that paint the fill, including sticky headers and grouped rows. Compare an engine with `corner-shape` support and one using the rounded fallback.
- Open the relevant empty, populated, pending and error states. Walk the keyboard path, reverse an interaction while it is running, and repeat with reduced motion where applicable. Check the resulting focus, value and position of persistent controls.
- Take a screenshot for hierarchy, wrapping and optical alignment. Wait for fonts to load before measuring text. Use a browser assertion for facts such as a label overflowing its control, moving controls or a lost focus target. Report each finding with the affected state and the evidence.

Further reading includes [LLM UI Smells](https://gist.github.com/birep/bb865b2799d3f86d55fde62d7911afbb), [Anthropic’s frontend design skill](https://github.com/anthropics/skills/tree/main/skills/frontend-design), and [Details that make interfaces feel better](https://jakub.kr/writing/details-that-make-interfaces-feel-better).

Online: https://ui.lostcoords.com/interface-design
