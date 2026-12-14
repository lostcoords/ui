// requestSubmit fires submit synchronously. An automatic save must leave an
// unfinished tag alone, even when a different field triggered the save.
const automatic = new WeakSet()

export const autoSubmitting = (form) => automatic.has(form)

export function requestAutosubmit(form) {
  automatic.add(form)
  try {
    form.requestSubmit()
  } finally {
    automatic.delete(form)
  }
}
