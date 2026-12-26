# The code on the htmx guide (app/views/home/htmx.html.erb): TSX for any server, and the script that loads the host.
module DocsHtmx
  ENTRY = <<~TS.strip.freeze
    // app/client.ts
    import "htmx.org"
    import "@lostcoords/ui/hosts/htmx"
  TS
  BUILD = "bun build app/client.ts --splitting --outdir public/assets".freeze
  EXTENSIONS = <<~TS.strip.freeze
    import "htmx.org"
    import "@lostcoords/ui/hosts/htmx"

    // An app that sets htmx.config.extensions lists the host's extension there, so a morph keeps what the kit keeps.
    htmx.config.extensions = "lc"
  TS
  TOAST_SCRIPT = <<~JS.strip.freeze
    document.dispatchEvent(
      new CustomEvent("lc:toast", { detail: { message: "Copied the link", tone: "success" } }),
    )
  JS
  TOAST_HEADER = <<~TSX.strip.freeze
    import { toastEvent } from "@lostcoords/ui/jsx"

    // In a handler: htmx fires lc:toast on the page when the response arrives.
    response.headers.set("HX-Trigger", JSON.stringify({ "lc:toast": toastEvent({ message: "Saved", tone: "success" }) }))
  TSX
  TOAST_HEADER_RAW = %(HX-Trigger: {"lc:toast": {"message": "Saved", "tone": "success", "timeout": 4000}}).freeze
  TRANSITION = <<~TSX.strip.freeze
    import { LcViewTransitionMetaTag } from "@lostcoords/ui/jsx"

    // In the layout's <head>, and the same name on both pages:
    <LcViewTransitionMetaTag />
    <h3 data-lc-transition-name={`project-${project.id}`}>{project.name}</h3>
  TSX
  TOAST_OOB = <<~TSX.strip.freeze
    import { LcToast, toastOob } from "@lostcoords/ui/jsx"

    // Beside the response's main fragment: htmx moves the toast into the layout's region.
    <>
      <LcCard>Saved</LcCard>
      {toastOob(<LcToast tone="success">Saved</LcToast>)}
    </>
  TSX
  TOAST_EVENT = <<~TS.strip.freeze
    import { toastEvent } from "@lostcoords/ui/jsx"

    toastEvent({ message: "Saved", tone: "success", timeout: 4000 })
    // { message: "Saved", tone: "success", timeout: 4000 }

    toastEvent({ message: "Saved", tone: "loud" })
    // TypeError: tone: loud is not one of default, primary, success, warning, destructive
  TS
  ANNOUNCE = <<~JS.strip.freeze
    document.dispatchEvent(
      new CustomEvent("lc:announce", { detail: { message: "3 results", politeness: "polite" } }),
    )
  JS
  ANNOUNCE_HEADER = %(HX-Trigger: {"lc:announce": {"message": "3 results"}}).freeze
  PENDING = <<~TSX.strip.freeze
    <LcButton hx-post="/deck/keep" hx-target="#deck">Keep</LcButton>
    <form hx-post="/projects" hx-target="#list">
      <LcInput name="name" />
      <LcButton type="submit">Create project</LcButton>
    </form>
  TSX
  PENDING_STYLE = <<~HTML.strip.freeze
    <style>
      [data-lc-pending] { cursor: progress; }
    </style>
  HTML
  CONFIRM = <<~TSX.strip.freeze
    <LcButton
      tone="destructive"
      hx-delete="/projects/7"
      hx-confirm="Delete this project?"
      data-turbo-confirm-description="Its notes go with it."
      data-turbo-confirm-accept="Delete"
    >
      Delete project
    </LcButton>
  TSX
  UPLOAD = <<~TSX.strip.freeze
    <form hx-post="/avatars" hx-encoding="multipart/form-data">
      <LcFileDrop name="avatar" title="Drop a photo or choose one" />
      <LcButton type="submit">Save</LcButton>
    </form>
  TSX
  PRESERVE = <<~TSX.strip.freeze
    <LcCollapsible id="filters" hx-preserve title="Filters">…</LcCollapsible>
  TSX
  LAZY = <<~TSX.strip.freeze
    <LcLazyFrame id="activity" src="/activity" />

    // Your route for /activity answers with what goes inside the frame:
    <ActivityList />
  TSX
  POLL = <<~TSX.strip.freeze
    <LcLazyFrame id="build" src="/build" poll="15s" />
  TSX
  INFINITE = <<~TSX.strip.freeze
    // One view answers every page: the same list, a page on.
    const Places = ({ page }: { page: number }) => (
      <LcInfiniteScroll id="places" next={page < last ? `/places?page=${page + 1}` : null}>
        {placesOn(page).map((place) => <li id={`place-${place.id}`}>{place.name}</li>)}
      </LcInfiniteScroll>
    )
  TSX
  MODAL = <<~TSX.strip.freeze
    // In the layout, once
    <LcModalFrame />

    <a href="/settings" hx-get="/settings" hx-target="#modal">Settings</a>

    // The route at /settings answers with the dialog, open
    <LcDialog id="settings" title="Settings" trigger={false} open>…</LcDialog>
  TSX
  DELAY = <<~TSX.strip.freeze
    <LcInput name="q" type="search" hx-get="/search" hx-trigger="input changed delay:300ms" hx-target="#results" />
  TSX
  CHECK = "bunx lc-check".freeze
  CHECK_CONFIG = <<~TS.strip.freeze
    // lc-check.config.ts
    export default {
      allow: { "views:app/views/map.tsx:kit_class": "the map's marker is drawn by hand" },
    }
  TS
end
