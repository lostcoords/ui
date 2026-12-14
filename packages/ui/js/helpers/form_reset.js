// A native reset button can run microtasks between listeners, before cancellation
// and the browser's reset. form.reset() normally finishes before the microtask.
export function afterFormReset(event, reset, signal) {
  const finish = () => {
    if (!signal?.aborted && !event.defaultPrevented) reset()
  }
  queueMicrotask(() => {
    if (event.eventPhase === Event.NONE) finish()
    else setTimeout(finish)
  })
}

// Resolve the field at reset time in case a morph replaced it.
export function onFormReset(controller, field, reset) {
  const { signal } = controller.abort
  const beforeReset = (event) => {
    if (field()?.form === event.target) afterFormReset(event, reset, signal)
  }
  // Queue the field's restore before the unsaved-changes guard checks the form on bubble.
  controller.listen(document, "reset", beforeReset, { capture: true })
}
