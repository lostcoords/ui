---
name: lostcoords-ui-review
description: Build, improve, redesign or review screens and examples using lostcoords-ui in Rails or TypeScript. Use for product design, composition, interaction, copy and control polish.
---

# Build and review a product screen

Read the installed kit’s [Interface design guide](../../../doc/guides/interface-design.md). Infer intent from the request. A review reports findings. Make changes when implementation is in scope. When the user wants to choose between directions, use the explore-ui skill.

## Design before choosing components

Walk the current task and capture it before editing. Note what the current screen does well. Then decide what this screen should be remembered for: one visual idea drawn from the product’s own subject, art and data. Choose the composition, colour, type, imagery, icons, depth and motion that carry it. Nothing in the kit’s catalogue limits that choice.

Render a full viewport early with realistic volume, navigation and actions. Try the hardest state beside the ordinary one. If the hierarchy hides what matters, or the screen could belong to any product, rethink it now.

## Implement and check

- Let colour, icons and shape carry the facts people decide on. Group with space and surfaces. Lead each row with what identifies it, and skip category eyebrows.
- Build app-specific pieces with your own HTML, CSS and components. Use the kit’s controls for shared interactions, restyled through public options, variables and classes on documented roots. Leave private parts, focus and keyboard behaviour intact.
- Compare before and after, or the chosen design and the build, at the same size and with the same data. Check desktop, a short phone such as 320 × 568 CSS pixels and each theme at 100% zoom. Take back anything the old screen still does better.
- Point at, press and release each kind of row and control. Look for seams, jumps and a second hover target. Check reduced motion separately.
- Use the keyboard. In nested controls, Escape dismisses only the active layer and returns focus to its trigger. Try success, failure and recovery, and check what the form submits.
- For substantial changes, get a fresh critique when authorised. Supply the task and screenshots without explaining the design. Ask what stands out, what they would press and what feels generic.
- Protect measurable regressions with tests. For a review, rank problems by impact and include the view and evidence for each.

[Interaction recordings](references/recordings.md) can help settle a specific question about timing or continuity.
