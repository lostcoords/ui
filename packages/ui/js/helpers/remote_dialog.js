import { isDialogOpen, openDialog } from "lostcoords/ui/helpers/dialog"
import { contextAnchor } from "lostcoords/ui/helpers/dialog_openers"
import { isDisabled } from "lostcoords/ui/helpers/disabled"
import { host } from "lostcoords/ui/helpers/host"

const BODY = "[data-lc-remote-dialog-body]"
export const REMOTE_OPENER = "a[href][data-lc-remote-dialog]:not([target]):not([download])"
const LOADING_DELAY = 150
const TIMEOUT = 40_000
const placeholders = new WeakMap()
const sessions = new Map()
let driver

export function useHost(adapter) {
  driver = adapter
}

export function delegateRemoteDialogs() {
  document.addEventListener("click", activate, { capture: true })
  // A refresh preserves the loaded body. Links and forms inside it still belong to the host.
  host.watch((element) => element.matches?.(BODY))
  document.addEventListener("lc:leave", (event) => {
    const { kind, target } = event.detail
    if (kind === "morph" && [...sessions.values()].some(({ frame }) => frame === target)) {
      event.preventDefault()
    } else if (kind === "render" || kind === "cache" || kind === "unload") {
      for (const session of sessions.values()) finish(session)
    }
  })
}

function activate(event) {
  if (!driver || event.defaultPrevented || event.button !== 0) return
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  const opener = event.target.closest?.(REMOTE_OPENER)
  if (!opener || opener.origin !== location.origin || isDisabled(opener)) return
  const url = opener.href
  const prepared = opener.dispatchEvent(
    new CustomEvent("lc-remote-dialog:before-open", {
      bubbles: true,
      cancelable: true,
      detail: { opener, url },
    }),
  )
  if (!prepared) return
  const dialog = document.getElementById(opener.dataset.lcRemoteDialog)
  if (!(dialog instanceof HTMLDialogElement)) return
  const frame = dialog.querySelector(BODY)
  if (!frame?.id || frame.closest("dialog") !== dialog) return

  event.preventDefault()
  // A host may bind a link on the target, ahead of its delegated listener.
  event.stopPropagation()
  if (isDialogOpen(dialog)) return
  const previous = sessions.get(dialog)
  if (previous) finish(previous)
  if (!placeholders.has(frame))
    placeholders.set(
      frame,
      [...frame.childNodes].map((node) => node.cloneNode(true)),
    )

  const session = {
    dialog,
    frame,
    url,
    lifetime: new AbortController(),
    leaving: false,
    request: null,
  }
  sessions.set(dialog, session)
  const signal = session.lifetime.signal
  dialog.addEventListener("lc-sheet:exit", () => cancel(session), { signal })
  dialog.addEventListener(
    "close",
    () => {
      if (!dialog.open) finish(session)
    },
    { signal },
  )
  openDialog(dialog, { opener, anchor: contextAnchor(dialog, opener) })
  load(session)
}

function cancel(session) {
  session.leaving = true
  session.request?.abort()
}

function finish(session) {
  if (sessions.get(session.dialog) !== session) return
  sessions.delete(session.dialog)
  cancel(session)
  session.lifetime.abort()
  restorePlaceholder(session.frame)
}

function current(session) {
  const { dialog, frame } = session
  return (
    sessions.get(dialog) === session &&
    !session.leaving &&
    isDialogOpen(dialog) &&
    dialog.isConnected &&
    dialog.contains(frame)
  )
}

function restorePlaceholder(frame) {
  frame.replaceChildren(...placeholders.get(frame).map((node) => node.cloneNode(true)))
  frame.scrollTop = 0
  frame.scrollLeft = 0
}

async function load(session) {
  if (session.request || !current(session)) return
  const { dialog, frame, url } = session
  const started = performance.now()
  const request = new AbortController()
  session.request = request

  const bodyFocused = frame.contains(document.activeElement)
  restorePlaceholder(frame)
  if (bodyFocused) focusBody(frame)
  const status = document.createElement("p")
  status.setAttribute("role", "status")
  frame.prepend(status)
  const delay = setTimeout(() => {
    if (current(session)) status.textContent = frame.dataset.lcLoading
  }, LOADING_DELAY)
  const timeout = setTimeout(() => request.abort(), TIMEOUT)

  let response
  try {
    response = await driver.load(url, frame, request.signal)
  } catch {
    response = { kind: request.signal.aborted ? "timeout" : "network", status: null, retry: true }
  } finally {
    clearTimeout(delay)
    clearTimeout(timeout)
    session.request = null
  }
  if (!current(session)) return
  if (!response.content) {
    status.remove()
    fail(session, response)
    return
  }

  const focused = document.activeElement
  const wasInBody = frame.contains(focused)
  const { scrollTop, scrollLeft } = frame
  driver.fill(frame, response.content)
  frame.scrollTop = scrollTop
  frame.scrollLeft = scrollLeft
  if (focused?.isConnected && dialog.contains(focused)) focused.focus({ preventScroll: true })
  else if (wasInBody && !dialog.contains(document.activeElement)) focusBody(frame)
  dialog.dispatchEvent(
    new CustomEvent("lc-remote-dialog:load", {
      bubbles: true,
      detail: {
        url,
        duration: performance.now() - started,
        bytes: response.bytes,
        serverTiming: response.serverTiming,
      },
    }),
  )
}

function focusBody(frame) {
  frame.tabIndex = -1
  frame.focus({ preventScroll: true })
}

function fail(session, failure) {
  const { dialog, frame, url } = session
  const retry = failure.retry ? () => load(session) : null
  const showError = dialog.dispatchEvent(
    new CustomEvent("lc-remote-dialog:error", {
      bubbles: true,
      cancelable: true,
      detail: { url, kind: failure.kind, status: failure.status, retry },
    }),
  )
  if (!showError || session.request || !current(session)) return

  const bodyFocused = frame.contains(document.activeElement)
  const message = document.createElement("p")
  message.setAttribute("role", "alert")
  message.textContent = frame.dataset.lcLoadError
  frame.replaceChildren(message)
  if (retry) {
    const button = document.createElement("button")
    button.type = "button"
    button.className = "lc-button lc-button--secondary lc-button--md"
    button.textContent = frame.dataset.lcRetry
    button.addEventListener("click", retry)
    frame.append(button)
    if (bodyFocused) button.focus({ preventScroll: true })
  } else if (bodyFocused) focusBody(frame)
}

// This GET owns only the body it asked for. A redirect, unrelated page or stream is not content
// for that body. Leave it to an ordinary visit. Later requests from installed forms are native.
export async function fetchBody(url, frame, signal, headers, tag) {
  const response = await fetch(url, {
    signal,
    redirect: "manual",
    headers: { Accept: "text/html, application/xhtml+xml", ...headers },
  })
  const { status } = response
  if (response.type === "opaqueredirect") return { kind: "redirect", status: null, retry: false }
  if (!response.ok)
    return { kind: "server", status, retry: status >= 500 || [408, 429].includes(status) }
  const unexpected = { kind: "payload", status, retry: false }
  const type = response.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase()
  if (type !== "text/html" && type !== "application/xhtml+xml") return unexpected
  const html = await response.text()
  const received = new DOMParser().parseFromString(html, "text/html").getElementById(frame.id)
  if (received?.localName !== tag) return unexpected
  return {
    content: received,
    bytes: new Blob([html]).size,
    serverTiming: response.headers.get("Server-Timing"),
  }
}
