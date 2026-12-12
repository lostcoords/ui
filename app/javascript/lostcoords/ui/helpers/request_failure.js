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
