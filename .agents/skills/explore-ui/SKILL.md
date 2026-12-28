---
name: explore-ui
description: Compare visual directions or interactions for a product, prototype a journey before a choice, or refine a selected design. Use when the user wants alternatives or a design study. Follow the host workflow for routine fixes and implementing an agreed design.
---

# Explore a product UI

Help the user choose by letting them try the work. Match the requested scope. Keep a study separate from production until implementation is in scope. Preserve the baseline and selected drafts.

## Find the decision

Read the app’s working agreement. Walk the current journey and capture it. Inspect adjacent screens, owned assets and the code that governs actions, permissions and data. Distinguish constraints from habits. A redesign can replace an awkward pattern wherever it recurs within scope.

Name the person, their first decision, what they need to see together and the result that matters. Identify the busiest or riskiest state. Decide what the comparison should teach. For [worked examples](references/examples.md), see a dispatch console, café passport and dictionary. Use the [prompt library](references/prompts.md) for reusable briefs.

Use the [repeatable comparisons](references/regressions.md) to test dense rows, confirmation, record titles and focus after sorting with the same data across drafts.

## Try different compositions

- Choose the product and visual direction before opening a component catalogue. Use whichever medium proves it quickly, including plain HTML and CSS. Set the density, typography, imagery and navigation for this task.
- Decide what reads as a phrase and what needs a shared column. Keep a name, direction arrow and destination close together as text changes. Give a total one clear home at each size. Align comparable dates and figures. Space sections more generously than facts within a section. Try the shortest and longest records together, then check what stays visible when a dialog gains an error.
- Start rows with the identifying content. Skip repeated category eyebrows unless they materially help selection. Title a record sheet with the record’s name. For a single frequent filter, try one toggle beside search before adding a row of pills.
- Reject decorative leading stripes on rows, cards and notices, including inset shadows and pseudo-elements. Use text, weight, an icon or a restrained fill. Keep a stripe only when an existing product convention gives it a specific meaning. Check the active and hovered rows side by side.
- Keep an established brand. On a fresh design or redesign, avoid beige or cream paper, display serifs or their pairing as a shortcut to character. Tie each choice to something specific in the product, brand or content.
- For a broad exploration, two or three distinct directions usually suffice. Change what people can see, compare or do. A dispatcher might work down an aligned ledger or investigate a case beside a live queue. For a specific question, vary only the part under study.
- Render the entire frame early at the primary viewport. Include navigation, persistent controls and realistic volume. Compare ordinary and difficult states with the same fictional records, language, permissions and clock. Check the structure without photos and with long or incomplete records.
- Try the real decision in both states. If the wrong thing draws the eye or essential context disappears, reconsider the hierarchy and rebuild the layout if needed. Keep a composition that works. For details people compare, try a compact list with aligned labels and values that wrap or stack when space runs short.
- Make the deciding interaction playable through its lasting result. Offer direct entry and reset. Keep the same record and edits when switching designs where possible. Keep comparison tools separate from product navigation. Simulate writes and mark the boundaries.
- Carry the idea through the requested journey. Use owned or original art where it helps recognition or understanding. Check crops and contrast at actual size before producing a set. Prototype meaningful motion through interruption, replay and reduced motion. Keep dynamic data editable and respect privacy.

When a dashboard feels heavy, keep the layout, viewport and records fixed. Remove repeated fills from headers, panels and secondary actions. Compare that version with the original before changing the palette. Verify that selection still reads next to hover and keyboard focus. Check dark mode separately.

## Review and decide

Open overlays with the actual app reset and styles loaded. Inspect the full viewport for the intended position, including after a validation error. A standalone native modal may need `margin: auto` after a reset. Verify a centered dialog stays centered, a sheet stays anchored and the primary action remains reachable. Reject misplaced overlays even when keyboard tests pass.

Compare matching screenshots in the browser at the host’s sizes, including a representative desktop and a short phone such as 320 × 568 CSS pixels. Inspect the whole frame, then text, images and controls at actual size. Check that actions remain visible as bars and the on-screen keyboard take space. Exercise repetition, cancellation, failure and retry. After success, return to the original view. Check the affected row, counts, totals and available actions against the confirmation. In nested controls, check which layer Escape closes and where focus returns. Check relevant themes and scripts. The [capture guide](references/capture.md) covers local comparisons.

For substantial work, seek an independent visual critique when authorised. Give the reviewer the task and comparable views without a preferred answer. Where do they look first? What slows them down? Test a focused change and recapture. If a first draft has a rendering bug, keep the original capture and retest with just that bug fixed before judging the design. Stop once the comparison answers the question.

Open the delivered preview from its final location. Link to the key moment, explain how to try it and recommend a direction with tradeoffs. Identify simulated behaviour and unverified states. When refining a favourite, preserve what worked and change only what solves a specific problem.

## Carry the design into the app

Keep the selected composition, density and identity. Use local components and semantic HTML and CSS for product-specific work. Map familiar interactions to the host’s controls. For lostcoords-ui, read the installed interface design guide and control contracts. Use public options, variables and utilities on documented roots. Preserve focus, keyboard behaviour and form semantics. Leave private internals alone.

Compare the implementation against the chosen draft with identical data and viewports. Report which controls were actually used and what passed in the app. Extract shared pieces when real reuse shows a common need.
