import { LcController } from "lostcoords/ui/helpers/controller"

import { onFormReset } from "lostcoords/ui/helpers/form_reset"

// lc_input and lc_textarea with char_count: writes how many characters the field holds under it,
// out of its maxlength when it has one ("12 / 80"). The server renders it where the value is known;
// this renders on connect, on input and change, and after a morph, which puts the server's count
// back. It counts what a person sees as one character (a grapheme): an emoji, a family of emoji or a
// kanji outside the BMP such as 𠮷 is 1, where the browser's maxlength counts UTF-16 units and Rails'
// length validation counts code points. Kana and common kanji are 1 in all three.
const segmenter =
  globalThis.Intl?.Segmenter && new Intl.Segmenter(undefined, { granularity: "grapheme" })

export function characters(text) {
  if (!segmenter) return Array.from(text).length
  let count = 0
  for (const _ of segmenter.segment(text)) count++
  return count
}

export default class extends LcController {
  static on = {
    input: { input: "render", textarea: "render" },
    change: { input: "render", textarea: "render" },
  }

  setup() {
    onFormReset(
      this,
      () => this.part("input") ?? this.part("textarea"),
      () => this.render(),
    )
    this.listen(document, "lc:arrive", ({ detail }) => detail.kind === "morph" && this.render())
    this.render()
  }

  render() {
    const input = this.part("input") ?? this.part("textarea")
    const output = this.part("char-count-output")
    if (!input || !output) return

    const { value, maxLength } = input
    const text = maxLength >= 0 ? `${characters(value)} / ${maxLength}` : String(characters(value))
    if (output.textContent !== text) output.textContent = text
  }
}
