// Compose through Chromium’s input method, so the browser owns the candidate and its events.
export async function composition(page) {
  const client = await page.context().newCDPSession(page)
  // What the page's own listeners saw, so a spec can tell the composition really was active.
  await page.evaluate(() => {
    window.keysSeen = []
    addEventListener(
      "keydown",
      (event) => window.keysSeen.push([event.key, event.isComposing, event.keyCode]),
      true,
    )
  })
  const ime_press = async (key, code, windowsVirtualKeyCode) => {
    for (const type of ["rawKeyDown", "keyUp"])
      await client.send("Input.dispatchKeyEvent", { type, key, code, windowsVirtualKeyCode })
  }
  return {
    compose: (text) =>
      client.send("Input.imeSetComposition", {
        text,
        selectionStart: text.length,
        selectionEnd: text.length,
      }),
    commit: (text) => client.send("Input.insertText", { text }),
    // A key as an input method sends it: the key down and up, with no character event. Playwright's
    // press adds one, and the page takes it for a keypress that submits a form, as no IME sends.
    enter: () => ime_press("Enter", "Enter", 13),
    escape: () => ime_press("Escape", "Escape", 27),
    down: () => ime_press("ArrowDown", "ArrowDown", 40),
    // Keys that arrived while composing.
    composedKeys: () =>
      page.evaluate(() =>
        window.keysSeen
          .filter(([, composing, code]) => composing || code === 229)
          .map(([key]) => key),
      ),
  }
}

// Only Chromium exposes a native IME to Playwright. Elsewhere replay the
// editing events, including a last input which still reports isComposing.
export async function fieldComposition(page, browserName, field) {
  await field.focus()
  if (browserName === "chromium") return composition(page)
  let start = true
  const edit = async (text, commit) => {
    await field.evaluate(
      (input, { text, start, commit }) => {
        const event = (type) =>
          input.dispatchEvent(new CompositionEvent(type, { bubbles: true, data: text }))
        if (start) event("compositionstart")
        event("compositionupdate")
        input.setRangeText(
          text,
          input.selectionStart,
          input.selectionEnd,
          commit ? "end" : "select",
        )
        input.dispatchEvent(
          new InputEvent("input", {
            bubbles: true,
            data: text,
            inputType: "insertCompositionText",
            isComposing: true,
          }),
        )
        if (commit) event("compositionend")
      },
      { text, start, commit },
    )
    start = commit
  }
  return { compose: (text) => edit(text, false), commit: (text) => edit(text, true) }
}
