// An app's own module, as Propshaft serves one (/assets/controllers/…), for work_budget.spec.js
// and work_assertions_run.rb, which name its lines in what they expect.

// Writes an inline style on <body> in every frame: the whole page restyles in each.
export function tick() {
  // Force a separate restyle in the same frame before the ordinary page-wide write.
  document.body.style.opacity = document.body.style.opacity === "0.99" ? "1" : "0.99"
  getComputedStyle(document.body).opacity
  document.body.style.setProperty("--tick", String(performance.now()))
  requestAnimationFrame(tick)
}

// A Lottie's SVG stand-in (wariwari's landing): 40 paths that a script restyles in every frame,
// inside #lottie, which no CSS animation tells the budget about.
export function lottie() {
  const box = document.createElement("div")
  box.id = "lottie"
  box.style.cssText = "width: 40px; height: 40px"
  box.innerHTML = `<svg width="40" height="40">${"<path d='M0 0h1'/>".repeat(40)}</svg>`
  document.querySelector("main").append(box)
  const paths = box.querySelectorAll("path")
  const frame = () => {
    for (const path of paths) path.style.setProperty("--t", String(performance.now()))
    requestAnimationFrame(frame)
  }
  frame()
}

// Writes a style, then reads the layout: a forced layout, the app's.
export function measure() {
  const main = document.querySelector("main")
  main.style.paddingTop = "1px"
  return main.offsetHeight
}

document.addEventListener("click", (event) => {
  if (event.target.closest("#work-probe")) measure()
})
