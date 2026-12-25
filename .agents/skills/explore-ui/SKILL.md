---
name: explore-ui
description: Explore alternative visual styles and flows for one or more product screens. Use for requests like “try different directions for these pages”, “prototype the experience before we decide”, or “keep polishing A and borrow this from B”. Make comparable interactive drafts with product-specific artwork and motion where useful. For routine fixes, a kit audit, or implementing an already specified design, follow the project's usual workflow.
---

# Explore a product UI

Help the user make a design decision by letting them try the product. Match the scope they asked for. If they want to choose the vision first, keep the work in a separate local prototype and leave production files alone. Retain the previous round so they can compare.

For a reusable brief, the [prompt library](references/prompts.md) covers a full exploration, a Shirabe walkthrough, original art, iteration and implementation. Read only the relevant section.

## Find what has to stay true

Read the host project's working agreement, adjacent screens, assets and the code that owns the behavior. Walk the existing UI when available. Trace entry, action, result, repeat and reversal. Identify the rules the artwork could accidentally break, such as private dates on a shared image or a second reward for a retry.

Write a short working brief. Who is here, what are they trying to do, what should they notice first, and what decision will the drafts settle? Name the product detail another app couldn't reuse. List the requested screens and the states that change the decision. Use this to budget effort. A single-screen request can compare one interaction in depth.

For a kit app, read the installed version's design guide and relevant component contracts. Inventory what can be reused, what needs app art, and what would require a kit change. In an isolated experiment, choose the quickest medium that can prove the idea. Keep host conventions for integration unless the user changes them. Be precise about which components were actually used.

## Make the comparison fair

In each kit direction, [check the first group](../../../doc/guides/interface-design.md#check-the-first-group) before extending it to the full screen.

- For a broad first pass, two or three directions usually suffice. Give each a different first decision, content hierarchy, navigation or interaction. Name each after what the user experiences. If only color and radius change, reconsider the alternatives.
- Use the same plausible fictional records, dates, language, progress and permissions in each direction. Include enough content to pressure the layout. Seed just before the most revealing interaction. Provide an empty or reset state. Keep real user data, writes and external side effects out of the demo.
- Prefer one working prototype with a small review switch outside the product navigation. Preserve screen, records and edits on switch. Support direct entry to a particular comparison. Walk the requested pages as a connected journey. Give secondary screens the same typography, imagery and interaction logic. Identify simulated boundaries.
- Use rendered text, real controls and responsive layout. Still mockups can choose a mood. Give uncertain gestures, transitions and navigation a playable test.
- Try each screen without its eyebrow or repeated page title. Skip decorative labels, translations that echo the heading and titles the app header already shows. Open the page directly on a phone. Keep the heading people need to tell where they are and preserve the semantic heading hierarchy.

## Give each screen a reason to exist

Compare neighboring views with the same records and with photos removed. If two views repeat the same items and action, test one destination with complementary ways to read it. A collection can show each place once while its journal keeps every date. Let one action update both. Check how the same item appears in someone else's shared collection.

Open the secondary surfaces at the same fidelity as the main screen. A calendar timeline can explain repeat visits. A chapter of related stickers can show the next goal. A uniform stack of gray rows can hide both relationships. Choose a structure that makes the difference visible at a glance, including when the record has no illustration.

## Art-direct the part that belongs to the product

Start with the project's identity, type and owned assets. Choose a visual device with a job, such as identifying a collection, recalling an event or explaining progress. Design the image crop and text-safe area for both phone and desktop before sourcing art. Check legibility on the busiest crop and design for missing media.

Use original illustration or generated scenes when they materially distinguish the direction. For a family of cutouts, keep line weight, palette, lighting, viewing angle and whitespace consistent. Inspect transparency and each item's silhouette at actual size. Use code or vectors for marks carrying variable data. Keep editable sources, provenance and licenses with the study. Treat generated examples as fictional.

If motion matters, build the full action through its persistent consequence. Anchor it to the real destination. Check anticipation, contact, reveal and rest frame by frame. Align light, perspective, outlines and materials with surrounding art. Give the user replay without another write, safe interruption and a reduced-motion result. Compare techniques on the same event when the medium itself is uncertain. A recording helps review timing.

## Review, deliver and iterate

Inspect matching screenshots side by side. Use host breakpoints or start with 1440, 390 and 320 CSS pixels. Check the relevant themes and scripts. Look for clipped art, obscured actions, text wrapping, lost hierarchy and layout jumps. Verify the primary path, state after repeat or undo, keyboard access, privacy, and motion changes in a browser. Use assertions for measurable behavior. Fix the causes and recapture affected views. The optional [capture guide](references/capture.md) covers static local prototypes and comparison boards.

Open the delivered artifact from its final location. Prefer a portable preview with local assets, a side-by-side board for the decision, and a short clip when movement matters. Lead with a link, how to try the key moment, a recommendation tied to the user's goal, and meaningful limitations. Separate prototype checks from app tests.

When the user chooses a direction, keep its strengths, identify the specific problem another idea solves, and change that part. Compare against the previous round under identical conditions. Move into the product only within the requested scope. Verify proposed kit improvements against published options before recommending a shared change.

Read [worked examples](references/examples.md) when choosing how to differentiate directions, fit custom art into a kit, or carry feedback into another round.
