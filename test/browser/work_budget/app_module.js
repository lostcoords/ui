// An app's own module, as Propshaft serves one (/assets/controllers/…), for work_budget.spec.js
// and work_assertions_run.rb, which name its lines in what they expect.

// Writes an inline style on <body> in every frame: the whole page restyles in each.
export function tick() {
  document.body.style.setProperty("--tick", String(performance.now()))
  requestAnimationFrame(tick)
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
