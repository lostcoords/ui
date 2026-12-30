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

Start with the product’s own language, assets and content. Preserve an established brand. Avoid reaching for beige or cream paper, a display serif or the two together just to give a screen personality. Use each when you can point to a specific reason, such as matching the masthead of a publication or showing the actual stock of a printed invitation.

Consider a dispatcher with 48 held shipments and a collection deadline. The same records can lead to very different desktop screens.

- **Find a costly delay.** A compact ledger aligns fees and cutoffs in narrow columns. Tabular figures and a quiet grid let the eye run down a full column. Keep the totals visible while selecting rows.
- **Recover a departure.** A board gives each route a lane, with the next departure in large type. Pack shipment identifiers under the cutoff so the dispatcher can spot a backlog and move work between routes.
- **Investigate a hold.** A narrow queue keeps the next case in sight. A wide inspection pane pairs the label image with the scan history. Keep the selected shipment and release action visible while evidence scrolls.

Choose the composition that makes the frequent decision easiest. A shared search field and confirmation dialog can serve all three.

## Use spacing to show what belongs together

Start with the decision. If one option meets the requirements, show why it fits and what still needs checking. Keep the decisive facts visible on a phone, even if one fewer row fits. When several options qualify, align their differences for comparison.

Before choosing components, mark the facts people read together and the values they compare down the page. Use the smallest gap within a phrase, a larger one between facts and the largest one between groups. Check the result with real text at the size people will use.

- **Within a row.** Read “You → Mika Ito” as one phrase. Keep the arrow close to both names as their lengths change. Align dates and amounts across rows. A fixed column for each name can leave the arrow stranded after a short name. Try the shortest and longest names side by side.
- **Across a screen.** Give a total one clear home. A desktop summary can carry it beside the list. When that panel disappears, move the total to the relevant group heading. Keep the unit and scope clear when search narrows the list.
- **Inside a dialog.** Group the amount, parties and explanation into one summary with its own internal spacing. A separate child for every line can repeat the dialog’s section gap five times. Trigger a failure on a short phone. Can the person still verify the amount and recipient while reaching Retry?
- **After a failure.** Keep the recovery action where the person just acted. Check that a shorter Retry label does not slide Back into the same spot. If the old action disappears, move focus to the next useful control.
- **Between rows.** Try the same rows with and without dividers. Keep the content, spacing and hit areas fixed. Can you tell where each action starts and match each value to its label before hovering?
- **Short choices.** A question and aligned radio circles usually group the answers. Give a wrapped label room to continue under its first word. A chevron can identify a disclosure without lines above and below it.
- **Destinations.** Icons, titles and chevrons can mark each link. Keep a subtitle close to its title. One divider before “Leave workspace” can separate that action from settings without splitting every pair of links.
- **Dense tables.** Trace a long, wrapped name across to the last column. Keep a subtle row divider if your eye slips to the next amount or time. Check the same row on a narrow screen.

Keep control edges, keyboard focus and forced-colour borders visible. Rows can touch. Keep their edges still on hover and press. If two rounded fills meet, inset the paint while keeping the full row clickable. Move the pointer across the boundary and over the chevron with motion enabled. Only the intended row should respond.

## Design a dense dashboard

Start with one work surface. Align the title, filters and table. Group related rows under a heading with space above it. Add a panel when it separates a distinct task. A tinted sidebar, a tinted group header and a filled button on every row can compete with the selected project.

- **Set priorities.** Give the main action the strongest fill. Try quiet, labelled row actions. Keep a visible input edge on white and on cards. A control needs a way to recognise it without hovering.
- **Separate states.** Keep the current destination recognisable when a neighbour is hovered or focused. Pair a restrained tint with weight, an icon or an underline. Skip decorative stripes along the leading edge of rows, cards and notices, including those drawn with inset shadows. Keep one only when it carries an established product meaning. Scope navigation colour to the list. Reserve status colours for meaning and keep the keyboard ring visible on every surface.
- **Stress the layout.** Filter from many rows to one error to none. Keep the selected filter, headers, counts and actions in place. Check a long path, a wrapped reason and a four-digit count. Try compact and regular rows, then tab through actions at phone width.
- **Isolate the cause.** Render the same records with fewer fills first. Then change only the neutral colours. Compare the views at the same size, including a dialog and its failed action. Check dark mode separately.

## Test the full screen

Render the whole viewport early, including navigation, persistent actions and enough real-looking records to scroll. Start at the size people use most. Try the hardest state alongside the ordinary one before repeating a pattern across the app.

Open the inspection pane with a long destination, a missing scan and a failed release. Can you still identify the shipment, see why it is blocked and reach the next action? At desktop size, check how many records and which evidence fit together. On a phone, try moving from the queue into a case and back without losing your place.

Look away and back. What catches your eye? If a dispatcher sees the totals but has to hunt for the blocked shipment, reconsider the hierarchy now. Rebuild the layout if the decision and its evidence cannot fit together. When the task already reads clearly, keep the composition and move on to the details.

Lead each row with what distinguishes it. Repeating the same category above every name slows scanning. Keep a category when it changes the decision, or put it in the detail view. Give a record sheet the record’s name as its title. “Shipment 4812” identifies the selection immediately. “Shipment details” spends that line describing the screen.

Match the filter to the task. If people keep checking one subset, try one labelled toggle beside search. A row of choices earns its space when people often switch among several groups. Check whether the last option is discoverable on a narrow screen and how much of the first result remains visible.

For details people compare, try a compact description list (`dl`) with labels and values in aligned columns. Let long values wrap. Stack each label above its value when space is tight. Keep a logical heading structure and remove repeated labels that compete with the information.

## Compare decisions

When a choice is still open, compare the smallest working examples that reveal the tradeoff. Hold the records, permissions, viewport and starting state steady. Change what people see together, how they move or how they act. Let the reviewer try the deciding action, see its consequence and reset.

For example, let an operator try the same shipment just before, at and after the cutoff. Simulate a late scan while a release is pending. Show what changed, who can act and how to recover. Keep sample data and simulated writes in a local prototype or [development gallery](https://ui.lostcoords.com/agents#gallery). Distinguish current rules from proposals.

## Map the design to the kit

Keep the chosen layout and density. Build product-specific pieces such as the route lane, label viewer or scan timeline in the app with semantic HTML, CSS and local components. A page layout such as `lc_page` or `LcPage` is an option when its frame fits. Extract a shared pattern once real uses show what they have in common.

- Use the installed kit’s controls for shared interactions. Check the documented options, keyboard behaviour and events. Preserve accessible names, focus, selection, validation, pending states and form submission.
- For confirmation within the same task, keep the identifying facts visible and offer review and a Back action in the same dialog, reserving a second dialog for an independent task.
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

## Filters and choices

Choose the interaction first. Use checkboxes for several form values, radios for one and a toggle for an independent on/off action. Use links when a filter changes the address. A toggle group with buttons or radios selects one value at a time, even when it looks like a row of pills.

Group short options under a visible heading. The kit gives each text chip a quiet edge and shows selection with a solid fill and a check. An existing icon or avatar keeps its place. Let the control state draw the check. Adding a second icon or changing the padding on selection can move the next option.

Try the longest translation at phone width, then select several options and clear one. Let filters wrap when people need to see the whole set. Use a scrolling row for shortcuts. Switch to rows when several labels need descriptions or people compare counts down a column.

## Light and dark surfaces

Test labels, placeholders, icons, focus and selection against the surfaces where they appear, including media, overlays and sticky headers. Pair colour with text or shape for status. Check the busiest image crop and the missing-image state.

Give secondary actions a tint. Keep the edges of empty fields and unchecked boxes visible. A lighter outline works for labelled choices when people can identify each control from its content and group. Check this on a blank screen, with several choices selected and with increased contrast.

[Text contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) · [Contrast for controls and meaningful graphics](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)

## Review before and after

1. **Match the views.** Compare before and after or the selected prototype and the build. Hold data, state, language, theme, viewport and scroll position steady. Wait for fonts and motion to settle. Include a representative desktop, a short phone viewport such as 320 × 568 CSS pixels and both sides of affected breakpoints. Check that persistent bars and the on-screen keyboard leave the active field and next action visible.
2. **Judge the whole screen.** For substantial changes, seek an independent visual review where permitted. Give the reviewer the task and matched views before explaining your choices. Ask what they notice first, where they would act and what gets in the way. Inspect alignment, wrapping, clipping and target spacing at 100% zoom.
3. **Try the journey.** Check keyboard and pointer use, relevant themes and reduced motion. Open each overlay with the app’s styles loaded. Check that a centred dialog stays centred and a sheet stays anchored, including after a failed action. For a menu in a dialog, press Escape and verify that only the menu closes and focus returns to its trigger. Continue the task. Try an interrupted action as well as success. Verify visible feedback, focus, retained values and what the form submits.
4. **Fix the cause.** Focus changes on problems the review revealed. Recapture the affected states and add a browser assertion for measurable regressions. Stop when the task works and the remaining choices are matters of preference. Show the most useful pair, explain the tradeoff and flag anything unverified.

Online: https://ui.lostcoords.com/interface-design
