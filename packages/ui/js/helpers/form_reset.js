// Resolve the field at reset time in case a morph replaced it. A native reset button
// can run microtasks between listeners, before cancellation and the browser's reset.
export function onFormReset(controller, field, reset) {
  const { signal } = controller.abort
  controller.listen(document, "reset", (event) => {
    if (field()?.form !== event.target) return
    const finish = () => {
      if (!signal.aborted && !event.defaultPrevented) reset()
    }
    queueMicrotask(() => {
      if (event.eventPhase === Event.NONE) finish()
      else setTimeout(finish)
    })
  })
}
