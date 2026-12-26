# Compare interaction recordings

Use a recording when there is a specific open question about timing, continuity or interruption. Name the task and what you need to learn.

1. Use the [Open UI index](https://github.com/21ar/open-ui/blob/main/guides/index.json) or the same file in a local checkout. Pick a close match and a second recording with a different constraint. Keep the revision, section, zero-padded ID and time offsets.
2. Follow each guide’s recording link and watch the frames before and after the action. Record the trigger, what stays still, what changes and the visible result. Identify the likeliest interruption separately. A guide can omit a step. In shots/0446 around 1.9–2.3 s, Delete changes to Confirm before the sheet closes.
3. Separate observations from the decision for the kit. Turn the decision into a browser check with a measurable result. Keep recordings, screenshots and local archive paths out of the repository.

Both examples below use revision `350e862`.

- **Payer search.** Compare the grouped fields and remote combobox. In shots/1760 around 5 s the amount stays visible while the category strip moves. In shots/1627 around 6–7 s the list closes and the keyboard returns. For the editor, hold a lookup, cancel it, then deliver the response. Verify that the original payer ID and ¥1,280 draft survive and focus returns to the editor.
- **Copy feedback.** Compare the share dialog and copy button. In shots/1864 around 1.3 s a confirmation appears below the QR card while the card remains visible. In shots/0295 around 3.3–3.8 s the menu disappears and feedback appears on the underlying screen. For the kit, hold the clipboard promise, close the dialog and focus another field. Resolve it and count exactly one visible confirmation without moving focus.
