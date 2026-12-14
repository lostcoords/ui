// A request reads every field. A timer set before composition, or even by
// another field, must wait too. Resume that work before reporting the final
// edit so normal debounce and change-only rules still apply.
export function formEdits(changed, resume) {
  const editors = new WeakMap()
  const pending = new WeakSet()
  const start = ({ target }) => {
    if (target.form) editors.set(target.form, target)
  }
  document.addEventListener("compositionstart", start)
  document.addEventListener("input", (event) => {
    // The feature may have loaded during composition.
    if (event.isComposing) start(event)
    else changed(event)
  })
  document.addEventListener("change", changed)
  document.addEventListener("compositionend", (event) => {
    const form = event.target.form
    editors.delete(form)
    if (pending.delete(form)) resume(form)
    changed(event)
  })
  return (form) => {
    if (editors.get(form)?.form !== form) return false
    pending.add(form)
    return true
  }
}
