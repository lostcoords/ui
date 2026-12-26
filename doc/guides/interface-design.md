# Interface design

Design the screen for the work people do. The app owns the composition and visual identity. The kit gives its controls consistent behaviour.

## Choose the scope

Infer the scope from the request. Follow the current path into the screen, through the action and back out. Capture the relevant states before editing. Look at neighbouring screens for language, expectations and friction.

- **Maintain.** Fix the reported issue or implement the supplied design. Preserve the surrounding conventions and check the affected states.
- **Improve.** Find what slows the person down. Change the parts responsible and compare the result with the current screen.
- **Redesign.** Reconsider the frame, navigation, hierarchy and interaction. Keep the product rules and useful cues. Challenge a familiar pattern when it gets in the way.
- **Explore.** When the goal is to choose a direction, let people try different ways to do the same work. Keep the study separate from production until implementation is in scope.

## Set the visual direction

For a new screen or a substantial redesign, write a short brief before opening the component catalogue. Who is here? What should they see first, compare side by side and do next? Choose the density, typography, colour, imagery and arrangement that make that possible. Sketch in plain HTML and CSS if it helps.

Consider a dispatcher with 48 held shipments and a collection deadline. The same records can lead to very different desktop screens.

- **Find a costly delay.** A compact ledger aligns fees and cutoffs in narrow columns. Tabular figures and a quiet grid let the eye run down a full column. Keep the totals visible while selecting rows.
- **Recover a departure.** A board gives each route a lane, with the next departure in large type. Pack shipment identifiers under the cutoff so the dispatcher can spot a backlog and move work between routes.
- **Investigate a hold.** A narrow queue keeps the next case in sight. A wide inspection pane pairs the label image with the scan history. Keep the selected shipment and release action visible while evidence scrolls.

Choose the composition that makes the frequent decision easiest. A shared search field and confirmation dialog can serve all three.

## Test the full screen

Render the whole viewport early, including navigation, persistent actions and enough real-looking records to scroll. Start at the size people use most. Try the hardest state alongside the ordinary one before repeating a pattern across the app.

Open the inspection pane with a long destination, a missing scan and a failed release. Can you still identify the shipment, see why it is blocked and reach the next action? At desktop size, check how many records and which evidence fit together. On a phone, try moving from the queue into a case and back without losing your place.

Look away and back. What catches your eye? Try removing repeated titles, decorative labels and competing emphasis. Keep the cues that help someone enter directly, distinguish an exception or understand what will happen. Preserve a logical heading structure.

## Compare decisions

When a choice is still open, compare the smallest working examples that reveal the tradeoff. Hold the records, permissions, viewport and starting state steady. Change what people see together, how they move or how they act. Let the reviewer try the deciding action, see its consequence and reset.

For example, let an operator try the same shipment just before, at and after the cutoff. Simulate a late scan while a release is pending. Show what changed, who can act and how to recover. Keep sample data and simulated writes in a local prototype or [development gallery](https://ui.lostcoords.com/agents#gallery). Distinguish current rules from proposals.

## Map the design to the kit

Keep the chosen layout and density. Build product-specific pieces such as the route lane, label viewer or scan timeline in the app with semantic HTML, CSS and local components. A page layout such as `lc_page` or `LcPage` is an option when its frame fits. Extract a shared pattern once real uses show what they have in common.

- Use the installed kit’s controls for shared interactions. Check the documented options, keyboard behaviour and events. Preserve accessible names, focus, selection, validation, pending states and form submission.
- Style the app freely. On a kit control, use its public options, theme variables and utility classes on the documented root. Leave private selectors, internal parts, focus indicators and interaction states to the control.
- Name actions with plain verbs. Follow the same wording through confirmation, failure and recovery. Give icon buttons accessible names. When visible text announces loading, make the spinner decorative with `label: nil` in Rails or `label={null}` in TSX.
- For a new interaction, start locally with native semantics and test the keyboard path, cancellation and recovery. For movement, follow the [motion guide](https://ui.lostcoords.com/motion) and keep the result clear with reduced motion.

Compare the implemented screen with the chosen design at the same size. If a control pushes evidence below the fold, revisit the fit before changing the whole composition.

## Connect related screens

Follow one record through the journey. Keep its name, status, available actions and feedback coherent. A destination can change scale or layout when the task changes. Check what stays selected, where focus lands and what the person sees on return.

When two pages share a frame, compare their header edges across the visit with `assert_lc_shared_layout` or `assertSharedLayout`. Measure only the elements meant to align. Fix a wider problem across the affected screens when in scope or report the tradeoff for follow-up.

## Phone starting points

For a touch-first screen, try these starting values if the app has no established scale. Choose a desktop density separately.

- Try 16 px for primary text, 14 px for secondary labels and 20–22 px for headings. Test the actual fonts and longest translations at large text sizes.
- Try 16 px at the edges, 8–12 px within a group and 24–32 px between sections. Let a filter group move to another line when it crowds the title.
- Aim for 44 px tap targets on frequent controls. Check neighbouring targets for overlap. Keep sheet actions reachable as content grows and the keyboard opens.

## Light and dark surfaces

Test labels, placeholders, icons, focus and selection against the surfaces where they appear, including media, overlays and sticky headers. Pair colour with text or shape for status. Check the busiest image crop and the missing-image state.

Secondary kit controls use `--accent` on the page and `--secondary` on tinted surfaces. Set `--lc-pill-bg` on a surface to share a different resting fill. Check contrast in both themes.

[Text contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) · [Contrast for controls and meaningful graphics](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)

## Review before and after

1. **Match the views.** Compare before and after or the selected prototype and the build. Hold data, state, language, theme, viewport and scroll position steady. Wait for fonts and motion to settle. Include a representative desktop, a phone at 320 CSS pixels and both sides of affected breakpoints.
2. **Judge the whole screen.** For substantial changes, seek an independent visual review where permitted. Give the reviewer the task and matched views before explaining your choices. Ask what they notice first, where they would act and what gets in the way. Inspect alignment, wrapping, clipping and target spacing at 100% zoom.
3. **Try the journey.** Check keyboard and pointer use, relevant themes and reduced motion. Try an interrupted action as well as success. Verify visible feedback, focus, retained values and what the form submits.
4. **Fix the cause.** Address the most consequential finding and recapture the affected states. Add a browser assertion for measurable regressions. Stop when the task works and the remaining choices are matters of preference. Show the most useful pair, explain the tradeoff and flag anything unverified.

Online: https://ui.lostcoords.com/interface-design
