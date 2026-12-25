---
name: lostcoords-ui-review
description: Build, change, or review screens and examples that use lostcoords-ui in Rails or TypeScript. Use for composition, interaction, UI copy, and component polish.
---

# Build and review kit UI

Read the [Interface design guide](../../../doc/guides/interface-design.md) for the installed kit version.

1. Before editing, name a sibling screen and a screen on the same journey. Open them and trace their shared layout, heading roles and interaction states. Include both references in the brief and any delegated review. For a new app, start with a directory and its detail view together. Choose realistic content, including a long label or an incomplete record.
2. [Check the first group](../../../doc/guides/interface-design.md#check-the-first-group) in the browser before repeating a layout. Use kit components and the app’s type, spacing, and colours. Group comparable records in a list or table. Give each label, badge, icon, surface, and movement a job. Name the action the way the result will describe it. Use one status announcement when text and a spinner show the same pending state.
3. Walk the relevant states in the browser at 320 CSS pixels and a representative desktop width. Check both themes when changing shared presentation. Try keyboard focus, a pending or failed request, and an interrupted interaction where those apply. Check reduced motion when anything moves.
4. Compare screenshots at the same viewport and state. Use the guide to review repeated layouts, redundant labels, generic copy and visual effects. Report concrete findings with the affected state and evidence. Use existing checks for observable behavior.

5. Navigate between the screens. Compare page edges and shared controls, then use the shared layout assertion for any alignment that must hold. Explain deliberate differences. When an improvement applies across screens, change the shared pattern together if in scope. Otherwise keep the existing pattern and report the affected screens, benefit and tradeoff as a follow-up.

For an existing screen, establish its task and begin the browser walkthrough with its current build.

## Optional interaction comparison

When choosing between two ways to handle an interaction, use the explore-ui workflow if available. Start with the task, an adjacent kit example and the question the example leaves open. Ordinary fixes and CI need no recordings.

1. Use the [Open UI index](https://github.com/21ar/open-ui/blob/main/guides/index.json) or the same file in a local checkout. Pick a close match and a second recording with a different constraint. Keep the revision, section, zero-padded ID and time offsets.
2. Follow each guide’s recording link and watch the frames before and after the action. Record the trigger, what stays still, what changes and the visible result. Identify the likeliest interruption separately. A guide can omit a step. In shots/0446 around 1.9–2.3 s, Delete changes to Confirm before the sheet closes.
3. Separate observations from the decision for the kit. Turn the decision into a browser check with a measurable result. Keep recordings, screenshots and local archive paths out of the repository.

Both examples below use revision `350e862`.

- **Payer search.** Compare the grouped fields and remote combobox. In shots/1760 around 5 s the amount stays visible while the category strip moves. In shots/1627 around 6–7 s the list closes and the keyboard returns. For the editor, hold a lookup, cancel it, then deliver the response. Verify that the original payer ID and ¥1,280 draft survive and focus returns to the editor.
- **Copy feedback.** Compare the share dialog and copy button. In shots/1864 around 1.3 s a confirmation appears below the QR card while the card remains visible. In shots/0295 around 3.3–3.8 s the menu disappears and feedback appears on the underlying screen. For the kit, hold the clipboard promise, close the dialog and focus another field. Resolve it and count exactly one visible confirmation without moving focus.
