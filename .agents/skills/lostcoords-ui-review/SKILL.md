---
name: lostcoords-ui-review
description: Build, improve, redesign or review screens and examples using lostcoords-ui in Rails or TypeScript. Use for product design, composition, interaction, copy and control polish.
---

# Build and review a product screen

Read the installed kit’s [Interface design guide](../../../doc/guides/interface-design.md). Infer intent from the request. A review reports findings. Make changes when implementation is in scope.

- **Maintain** a supplied design or fix a fault in place. Check the affected states.
- **Improve** the parts that make the task harder. Compare with the current experience.
- **Redesign** the frame, navigation, visual language or flow as needed. Question existing patterns, including ones shared by several screens.
- **Explore** genuinely different ways to do the work when the user wants a choice. Use the explore-ui skill when available. A clear brief can go straight to one design.

## Design before choosing components

Walk the current task and capture the baseline before editing. Inspect nearby screens for terminology, behaviour and friction. Preserve product rules, data and permissions. For substantial work, name the first decision, what must stay visible, the visual direction and the hardest state.

Choose composition, density, typography and art independently of the kit catalogue. Preserve an established brand. For a new design or redesign, use beige or cream paper, a display serif or the two together only when the product, brand or content gives each a specific purpose.

Render a full viewport early with realistic volume, navigation and actions. Try the hardest state beside the ordinary one. Can someone spot the exception and act without losing their place? If the hierarchy hides what matters, rethink it now and rebuild the layout if needed. Keep a composition that works.

## Implement and check

- Trace one row from its first label to its last action. Keep related words and icons close and align values people compare. Try both short and long names. Group related dialog facts into one block so the section gap applies once. Check that the identifying facts, error and next action fit together on a short screen.
- Compare rows with and without decorative dividers at the same spacing. Look for a change of task or a value that is hard to trace across a wrapped row. Preserve control edges, hit areas and focus indicators, including in forced colours.
- With normal motion, hover the row, its trailing icon and the boundary with its neighbour. Press and release. Check for a moving divider, an exposed seam or a second hover target. Keep the full target and keyboard focus ring when adjusting the painted area. Check reduced motion separately.
- Build app-specific pieces with semantic HTML, CSS and local components. Extract shared patterns after demonstrated reuse. Map shared interactions to the installed kit’s controls. Use public options, variables and utilities on documented roots. Leave private parts, focus and interaction behaviour intact.
- Read the first line of each result and its sheet. Lead with what identifies the record. Remove repeated category eyebrows and generic titles such as “Item details”. Check whether frequent filters justify their own row at the shortest usable height.
- Where comparison matters, try a compact list of aligned labels and values. Wrap long values or stack each pair as space narrows.
- Compare matched before and after views or the chosen design and implementation. Check desktop, a short phone such as 320 × 568 CSS pixels, relevant themes and breakpoints. Inspect at 100% zoom. Check that bars and the on-screen keyboard leave active fields and actions visible. Use shared layout assertions only for intended alignment.
- For substantial changes, get an independent visual critique when authorised. Supply the task and screenshots without explaining the design first. Ask what stands out, which action they would take and where they hesitate. If working alone, review the screenshots separately from the code.
- Try success and a likely interruption in the browser. For nested controls, check that Escape dismisses only the active layer and returns focus to its trigger. Check keyboard access, feedback, retained values, submitted data and reduced motion where relevant. Protect measurable regressions with tests.
- Prioritise concrete problems by impact. Focus fixes on those problems and recapture affected states. Stop when only preferences remain. Show the useful comparison and note remaining tradeoffs or unverified states. For a review, include the affected view and evidence for each finding.

[Interaction recordings](references/recordings.md) can help settle a specific question about timing or continuity.
