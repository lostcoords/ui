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
