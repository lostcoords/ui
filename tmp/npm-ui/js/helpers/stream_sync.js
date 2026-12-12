import { Turbo } from "@hotwired/turbo-rails"
import { topModalElement } from "./dismiss_stack.js"


const SOURCE = "turbo-cable-stream-source"
const FLAG = "data-lc-stream-disconnected"
const GRACE = 3000
const WAIT = 1000
const EDITING = "input, textarea, select, [contenteditable]:not([contenteditable='false'])"

const lost = new Set()
const seen = new WeakSet()
let started = false
let flagTimer = null
let refreshTimer = null
let flagged = false

export function watchStreams() {
  if (started) return
  started = true
  new MutationObserver(look).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["connected"],
    subtree: true,
  })
  document.addEventListener("turbo:load", look)
  look()
}

function look() {
  for (const source of document.querySelectorAll(SOURCE)) {
    if (source.hasAttribute("connected")) {
      seen.add(source)
      lost.delete(source)
    } else if (seen.has(source)) lost.add(source)
  }
  for (const source of lost) if (!source.isConnected) lost.delete(source)

  if (lost.size) {
    clearTimeout(refreshTimer)
    flagTimer ??= setTimeout(flag, GRACE)
  } else {
    clearTimeout(flagTimer)
    flagTimer = null
    if (flagged) recovered()
  }
}

function flag() {
  flagged = true
  document.documentElement.setAttribute(FLAG, "")
}

function recovered() {
  flagged = false
  document.documentElement.removeAttribute(FLAG)
  refresh()
}

function refresh() {
  if (busy()) {
    refreshTimer = setTimeout(refresh, WAIT)
    return
  }
  Turbo.session.refresh(document.baseURI)
}

function busy() {
  if (topModalElement() || document.querySelector("dialog[open], :popover-open")) return true
  return document.activeElement?.matches(EDITING) ?? false
}
