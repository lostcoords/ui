// Serves the htmx project's site (build.mjs) and answers the swaps its pages ask for: what a server
// the kit never sees would answer. A toast by hx-swap-oob, a 500, a 422, an HX-Trigger.
//
//   node test/browser/htmx/server.mjs <directory> <port>
import { createServer } from "node:http"
import { readFile } from "node:fs/promises"
import { extname, join, normalize } from "node:path"

const [directory, port] = process.argv.slice(2)
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json" }

// The toast an out-of-band swap brings, from the site's own page for the toast case; the site may
// not be built yet when Playwright starts this, so it is read on the first answer that needs it.
const toastHtml = async () =>
  (await readFile(join(directory, "toast.html"), "utf8")).match(/<section id="case-success">\n([\s\S]*?)<\/section>/)[1]

const html = (response, status, body, headers = {}) => {
  response.writeHead(status, { "Content-Type": "text/html; charset=utf-8", ...headers })
  response.end(body)
}
const later = (ms, then) => setTimeout(then, ms)
const frame = async (response, name) => html(response, 200, await readFile(join(directory, "fx/frames", `${name}.html`), "utf8"))
const page = (request) => new URL(request.url, "http://localhost").searchParams.get("page")

// The emoji picker's catalog, as the engine serves it: sections of options (a handful here).
const catalog = `<section role="group" aria-label="Smileys" data-slot="emoji-picker-section" data-section="smileys_emotion">
<header aria-hidden="true"><h3>Smileys</h3><span>2</span></header>
<div data-slot="emoji-picker-grid">
<button type="button" role="option" tabindex="-1" title="grinning face" aria-selected="false" aria-label="grinning face" data-emoji="😀" data-search="😀 grinning face" data-search-name="grinning face" data-search-labels="grinning face"></button>
<button type="button" role="option" tabindex="-1" title="party popper" aria-selected="false" aria-label="party popper" data-emoji="🎉" data-search="🎉 party popper" data-search-name="party popper" data-search-labels="party popper"></button>
</div></section>`

// What the form endpoints saw, by path: each request's Idempotency-Key, read back through /fx/seen.
const seen = {}
const record = (request) => {
  const { pathname } = new URL(request.url, "http://localhost")
  const calls = (seen[pathname] ??= [])
  calls.push(request.headers["idempotency-key"] ?? null)
  return calls.length
}

// What the frames' endpoints saw, by path.
const asked = {}
const ask = (request) => {
  const { pathname } = new URL(request.url, "http://localhost")
  return (asked[pathname] ??= []).push(true)
}

let finished = false

// The stream: each open connection, and whether the server is down (a 503 to a new one, which hx-sse
// treats as a failed reconnect). /fx/stream/down also ends the open ones; /fx/stream/up lets them back.
const streams = new Set()
let down = false
let feeds = 0

const answers = {
  "/fx/reset": (_, response) => {
    for (const path of Object.keys(seen)) delete seen[path]
    html(response, 200, "reset")
  },
  "/fx/seen": (_, response) => {
    response.writeHead(200, { "Content-Type": "application/json" })
    response.end(JSON.stringify(seen))
  },
  // Saves, a moment later.
  "/fx/save": (request, response) => {
    record(request)
    later(400, () => html(response, 200, "Saved"))
  },
  // Fails the first time (a 500 that is not swapped), then saves.
  "/fx/flaky": (request, response) => {
    const call = record(request)
    later(100, () => (call === 1 ? html(response, 500, "<p>Broke</p>") : html(response, 200, "Saved")))
  },
  // An Undo, answered as a boosted form is: the address stays.
  "/fx/undo": (request, response) => {
    record(request)
    html(response, 200, "Saved", { "HX-Push-Url": "false" })
  },
  "/fx/save-fails": (request, response) => {
    record(request)
    later(400, () => html(response, 500, "<p>Broke</p>"))
  },
  // The first request is still running under its key (409), the second is the answer.
  "/fx/processing": (request, response) => {
    const call = record(request)
    later(50, () =>
      call === 1
        ? html(response, 409, "", { "Lc-Failure": "processing", "Retry-After": "1" })
        : html(response, 200, "Saved"),
    )
  },
  "/fx/hang": (request, response) => {
    record(request)
    later(3000, () => html(response, 200, "Late"))
  },
  // Frames (frames.tsx writes what they answer with): a lazy frame's content, a list's next page. Their
  // requests are counted apart from the forms', which another file resets while these run.
  "/fx/frame/reset": (_, response) => {
    for (const path of Object.keys(asked)) delete asked[path]
    finished = false
    html(response, 200, "reset")
  },
  "/fx/frame/seen": (_, response) => {
    response.writeHead(200, { "Content-Type": "application/json" })
    response.end(JSON.stringify(Object.fromEntries(Object.entries(asked).map(([path, calls]) => [path, calls.length]))))
  },
  "/fx/frame/activity": (request, response) => (ask(request), frame(response, "activity")),
  // Fails three times (a lazy frame tries twice by itself), then answers.
  "/fx/frame/heals": (request, response) =>
    ask(request) <= 3 ? html(response, 500, "<p>Broke</p>") : frame(response, "heals"),
  "/fx/frame/missing": (request, response) => (ask(request), html(response, 404, "<p>Not here</p>")),
  "/fx/frame/count": (request, response) => html(response, 200, `<p id="count">Poll ${ask(request)}</p>`),
  "/fx/frame/places": (request, response) => (ask(request), frame(response, `places-${page(request)}`)),
  "/fx/frame/manual": (request, response) => (ask(request), frame(response, `manual-${page(request)}`)),
  "/fx/frame/down-list": (request, response) => (ask(request), html(response, 500, "<p>Broke</p>")),
  "/fx/frame/short": (request, response) => (ask(request), html(response, 204, "")),
  // A polled record, and its answer once it is done (armed by the spec): the server sends the reader on.
  "/fx/frame/finish": (_, response) => ((finished = true), html(response, 200, "armed")),
  "/fx/frame/moved": (request, response) => {
    ask(request)
    if (!finished) return html(response, 200, `<p id="moved">Working</p>`)
    response.writeHead(302, { Location: "/next.html" })
    response.end()
  },
  "/fx/stream/down": (_, response) => {
    down = true
    for (const stream of streams) stream.end()
    streams.clear()
    html(response, 200, "down")
  },
  "/fx/stream/up": (_, response) => ((down = false), html(response, 200, "up")),
  "/fx/stream/reset": (_, response) => ((down = false), (feeds = 0), html(response, 200, "reset")),
  "/feed/stream": (request, response) => {
    if (down) return html(response, 503, "down")
    response.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" })
    response.write(": open\n\n")
    streams.add(response)
    request.on("close", () => streams.delete(response))
  },
  // The list as the page renders it, with the attributes that fetch it again.
  "/feed": (_, response) => html(response, 200, `<ul id="feed" hx-get="/feed" hx-trigger="htmx:sse:after:connection from:#stream" hx-swap="outerMorph"><li>Feed ${++feeds}</li></ul>`),
  "/fx/frame/empty": (request, response) => (ask(request), html(response, 200, "")),
  "/fx/frame/dialog": (request, response) => (ask(request), frame(response, "dialog")),
  "/fx/session": (_, response) => html(response, 401, "", {}),
  "/fx/redirect": (_, response) => response.writeHead(302, { Location: "/ready" }).end(),
  "/fx/too-large": (_, response) => html(response, 413, ""),
  "/emoji/catalog.json": (_, response) => html(response, 200, catalog),
  "/ready": (_, response) => html(response, 200, "ready"),
  // The fragment for the target, and a toast for the region beside it.
  "/fx/toast": async (_, response) =>
    html(response, 200, `Saved the project.<div hx-swap-oob="beforeend:#lc-toasts">${await toastHtml()}</div>`),
  "/fx/header-toast": (_, response) =>
    html(response, 200, "", { "HX-Trigger": JSON.stringify({ "lc:toast": { message: "Saved", tone: "success" } }) }),
  "/fx/header-announce": (_, response) =>
    html(response, 200, "", { "HX-Trigger": JSON.stringify({ "lc:announce": { message: "3 results", politeness: "polite" } }) }),
  "/fx/500": (_, response) => html(response, 500, "<p>Something broke on our side</p>"),
  "/fx/503": (_, response) => html(response, 503, "<p>Back soon</p>", { "Retry-After": "30" }),
  "/fx/422": (_, response) => html(response, 422, "<strong>Name can't be blank</strong>"),
  // The form again, validating (X-Lc-Validate): the field it names is invalid.
  "/fx/validate": (_, response) =>
    html(
      response,
      200,
      `<form id="live" action="/fx/validate" method="post" data-lc-validate>
  <div class="lc-field" data-slot="field">
    <label for="live-name">Name</label>
    <input id="live-name" name="name" aria-invalid="true" aria-describedby="live-name-error">
    <p id="live-name-error" data-slot="field-error">Name can't be blank</p>
  </div>
</form>`,
    ),
  "/fx/ok": (_, response) => html(response, 200, "Done"),
  "/fx/slow": (_, response) => later(700, () => html(response, 200, "Slow answer")),
  // Answers once the whole body has arrived, a moment later, so the upload's progress shows.
  "/fx/upload": (request, response) => {
    request.resume()
    request.on("end", () => later(500, () => html(response, 200, "Uploaded")))
  },
}

createServer(async (request, response) => {
  const { pathname } = new URL(request.url, "http://localhost")
  const answer = answers[pathname]
  if (answer) return answer(request, response)
  try {
    const file = join(directory, normalize(pathname).replace(/^\/+/, ""))
    const body = await readFile(file)
    response.writeHead(200, { "Content-Type": TYPES[extname(file)] ?? "application/octet-stream" })
    response.end(body)
  } catch {
    html(response, 404, "Not found")
  }
}).listen(Number(port), "127.0.0.1")
