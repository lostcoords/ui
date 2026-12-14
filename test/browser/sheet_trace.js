// node test/browser/sheet_trace.js test/dummy/tmp/traces/<capture>.json
// Use --submit to include Save. Keep the JSON rows of a new interaction in
// sheet_keyboard_traces.json under its browser and benchmark (e.g. "B4 panned").
// Keep just the inputs for sheet_keyboard.spec.js. Time starts at first field focus.
// The original phones were 440px wide on iOS and 448px on Android. Each reading
// is [ms, visualViewport.height, innerHeight, offsetTop?, scrollY?]. Safari can
// reset scrollY before offsetTop. Chrome can pan without page scroll. Include changes
// between events too. The sheet's position and scroll are outputs, never replay inputs.
import { readFileSync } from "node:fs"

const { events, samples } = JSON.parse(readFileSync(process.argv[2], "utf8"))
const field = (event) =>
  event.target === "input[name=q]"
    ? "results-search"
    : /^(?:input|textarea)#([\w-]+)/.exec(event.target)?.[1]
const start = events.find((event) => event.type === "focusin" && field(event))?.t
if (start === undefined) throw new Error("This recording contains no keyboard field focus")
const steps = []
let last
let tap
for (const event of [...events, ...samples].sort((a, b) => a.t - b.t)) {
  const { type, viewport, innerHeight } = event
  const ms = Math.round(event.t - start)
  if (type === "touchend") tap = event
  if (ms < 0) continue
  // Older event records omit scrollY. Sample both coordinates together.
  if (event.scrollY !== undefined || !last) {
    const scrollY = event.scrollY ?? viewport.offsetTop
    const reading = [viewport.height, innerHeight]
    if (viewport.offsetTop || scrollY) reading.push(viewport.offsetTop)
    if (viewport.offsetTop !== scrollY) reading.push(scrollY)
    if (reading.join() !== last) steps.push([ms, ...reading])
    last = reading.join()
  }
  if (type === "submit" && process.argv.includes("--submit")) steps.push([ms, "submit"])
  const id = field(event)
  if (!id) continue
  if (type === "focusin") {
    const pressed = tap && field(tap) === id && event.t - tap.t < 200
    steps.push(pressed ? [ms, "tap", id, tap.y] : [ms, "focus", id])
  } else if (type === "focusout" && !field({ target: event.related })) {
    // The phone's submit button closed the dialog. Keep it open to test dismissal.
    steps.push([ms, "blur"])
  } else if (type === "compositionstart" || type === "compositionend") {
    steps.push([ms, type])
  }
}
console.log(JSON.stringify(steps))
