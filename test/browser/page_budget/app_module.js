// An app's own module, as Propshaft serves one (/assets/controllers/…), for page_budget.spec.js
// and page_assertions_run.rb, which name its functions in what they expect.

// Keeps the main thread for 80 ms, in a task of its own.
export function blockSoon() {
  setTimeout(function block() {
    const end = performance.now() + 80
    while (performance.now() < end) {}
  })
}

// Listens for unload, which keeps the page out of the bfcache.
export function listenForUnload() {
  addEventListener("unload", function flush() {})
}
