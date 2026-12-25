# Interface design

Build the screen around what someone came to do. Use the same guidance before you write the markup and when you review the result.

## Start with the task

Identify the person, their first decision and what they need to see. Open a screen with a similar task and follow the route a person takes into or out of this one. Trace their shared layout and components. Reuse the app’s names, page width, spacing, type, colours and interaction states. Start with believable data, including a long name and a missing value.

Before any visible change, capture the current screen at each review width. Identify which elements have equal importance and which edges should line up. Find the part of the page that deserves the most attention. On a product page that may be a worked example or a live demo. In an expense list it may be the amounts and who paid. Design that part first.

For a new screen or a substantial redesign, write a short brief before changing the markup. Name the audience, their task, the primary action, the reference screens and the patterns you would reuse, and the content that should stand out. Describe how the app’s palette, type and layout serve this task. If the same plan would fit an unrelated product, revise it around the real content and the app’s own patterns.

## Check the first group

Before building the rest of a screen, render one complete group in its actual surroundings. Include the next heading and any fixed navigation. For a history, group related entries by the person, place or date readers look for. Try an ordinary row, a long one, a missing image and an independent action together. For a form, reveal the validation message or third-party control that takes the most room.

At phone and desktop widths, scan the group before reading every word. Can you find the next group, tell what changed and see what opens? Show shared context once. Try removing repeated labels, rules and badges. Keep the cues that distinguish an exception or an action. Compare the result with a sibling screen and the next step using the same data. Fix awkward breaks, uneven gaps and competing actions here, then reuse the pattern.

## Explore decisions while planning

When the right action depends on who is looking, what happened earlier or which evidence is current, build a small interactive comparison before choosing the behaviour. Start with a real case where someone could make the wrong decision. For a visual adjustment, use the before and after screenshots in Check the result.

- Show the current and proposed screens with the same inputs. Label simulations and draft copy. Use an offline HTML file or a development gallery with sample records so the reviewer can try actions without changing an account.
- Lead with a few named situations. For example, let the reviewer switch between an invitation that is pending, one that expired and one the recipient already accepted. Show what the sender and recipient can each see and do.
- Let the reviewer vary the inputs independently, try an action and reset. Include missing and conflicting data, repeated actions, failures and recovery. Test both sides of a threshold and the boundary itself. Explain unavailable choices.
- Group cases that lead to the same decision. Keep a full table available when it helps check coverage. Separate existing rules from proposals and identify the choices still open.
- Walk through the result again at phone and desktop widths. Can someone tell what happened and what to do next? Move supporting detail out of the way, remove redundant states and turn the agreed behaviours into tests.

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

- Choose heading sizes for related sections together. The compact heading starts at 20 px bold with 26 px leading. The standard heading starts at 22 px. If controls crowd one of two equal headings, try moving the controls together onto a second row before shrinking that heading. Keep semantic heading levels in order regardless of size.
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

## Visual review for every change

1. **Match the screenshots.** Compare before and after side by side at 320 CSS pixels and a representative desktop width. Check both sides of affected breakpoints. Use the same data, state, language, theme, viewport and scroll position. Wait for fonts and motion to settle. For a new screen, compare with the closest sibling.
2. **Look at the whole screen.** What draws the eye first? Check how headings, actions and content share space across columns. Give each shadow, badge and animation a purpose in hierarchy, feedback or state. Look for repeated labels, competing emphasis and gaps left by removed content. Navigate between the reference screens and watch for shifts in page edges, headings and controls.
3. **Inspect at 100% zoom.** Keep neighbouring sections in view. Compare the baselines, size and weight of peer headings. Follow gutters and row edges. Look for a button stranded on its own row, awkward line breaks, clipped labels, horizontal scrolling and controls covering content. Check corners on the surfaces that paint the fill, including sticky headers and grouped rows. Compare engines with and without `corner-shape` support.
4. **Exercise the layout.** Try long names, realistic amounts and the longest labels in supported languages. Check both themes for shared UI and the relevant empty, populated, pending and error states. Hover, follow the keyboard path and reverse an interaction in progress. Repeat with reduced motion. Check focus, values and the position of persistent controls.
5. **Fix and recapture.** Add a browser assertion for measurable regressions such as misaligned headings or lost focus. Show the most informative matched pair, describe what you checked by eye and flag unverified states. Explain intentional differences by the user need they serve. For shared improvements, name the affected screens and tradeoffs. Update them together when in scope or propose the wider change as a follow-up.

Further reading includes [LLM UI Smells](https://gist.github.com/birep/bb865b2799d3f86d55fde62d7911afbb), [Anthropic’s frontend design skill](https://github.com/anthropics/skills/tree/main/skills/frontend-design), and [Details that make interfaces feel better](https://jakub.kr/writing/details-that-make-interfaces-feel-better).

Online: https://ui.lostcoords.com/interface-design
