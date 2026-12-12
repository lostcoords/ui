// The kit's own fetches that keep their own failure state (lc_search's inline note, a lazy frame's
// button) tell the app through the same event as the request toasts, without showing a toast:
// lc-request:failed, from target, with { kind, status, url, retry, retryAfter, attempts, form }. An app's
// listener (an error tracker, analytics) hears every failure of a request the person waits on.
// helpers/requests dispatches the toast kinds through reportRequestFailure.
export function announceRequestFailure(
  target,
  {
    kind = "server",
    status = null,
    url = null,
    retry = null,
    retryAfter = null,
    attempts = 1,
  } = {},
) {
  const from = target?.isConnected ? target : document
  const form = target instanceof HTMLFormElement ? target : null
  const event = new CustomEvent("lc-request:failed", {
    bubbles: true,
    cancelable: true,
    detail: { kind, status, url, retry, retryAfter, attempts, form },
  })
  from.dispatchEvent(event)
  return event
}

// The HTML a kit widget asks the server for (lc_search's results, the combobox's options): asked
// for again once when there was no answer or a 5xx, after up to a second at random (full jitter).
// Any other answer is the server's word. A failure rejects with the response's status, when there
// was one, and the attempts made; the widget shows its own note and tells the app through
// announceRequestFailure. An aborted request rejects as it is.
export async function fetchHtml(url, { signal, headers = {} } = {}) {
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(url, { headers: { Accept: "text/html", ...headers }, signal })
      if (response.ok) return await response.text()
      throw Object.assign(new Error(`${url} answered ${response.status}`), {
        status: response.status,
      })
    } catch (error) {
      const answered = error.status && error.status < 500
      if (error.name === "AbortError" || answered || attempt === 1)
        throw Object.assign(error, { attempts: attempt + 1 })
      await new Promise((resolve) => setTimeout(resolve, Math.random() * 1000))
    }
  }
}
