/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
// The htmx project's frames page and what its server answers with, written by the kit's own components
// (LcLazyFrame, LcInfiniteScroll, LcModalFrame), so a spec runs the markup an app renders.
//
//   bun test/browser/htmx/frames.tsx <directory>    writes <directory>/frames-body.html and <directory>/fx/frames/*.html
import { mkdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { h, LcDialog, LcInfiniteScroll, LcLazyFrame, LcModalFrame } from "../../../packages/ui/jsx/index.ts"

const [directory] = process.argv.slice(2)
if (!directory) throw new Error("usage: frames.tsx <directory>")
const write = (path: string, html: { toString(): string }) => {
  mkdirSync(join(directory, path, ".."), { recursive: true })
  writeFileSync(join(directory, path), html.toString())
}

// The page: each frame is what an app renders, with the fixture server's addresses.
write(
  "frames-body.html",
  [
    <h1>Frames</h1>,
    <section id="lazy-section">
      <div style="block-size: 150vh">Scroll down</div>
      <LcLazyFrame id="activity" src="/fx/frame/activity" />
    </section>,
    <LcLazyFrame id="heals" src="/fx/frame/heals" />,
    <LcLazyFrame id="missing" src="/fx/frame/missing" />,
    <LcLazyFrame id="status" src="/fx/frame/count" poll={1} />,
    <LcLazyFrame id="done" src="/fx/frame/moved" poll={1} />,
    <section id="list-section">
      <div style="block-size: 100vh">Scroll down</div>
      <LcInfiniteScroll id="places" next="/fx/frame/places?page=2">
        <li id="place-1">Cafe 1</li>
        <li id="place-2">Cafe 2</li>
      </LcInfiniteScroll>
    </section>,
    <LcInfiniteScroll id="manual" next="/fx/frame/manual?page=2" start="manual">
      <li>Manual 1</li>
    </LcInfiniteScroll>,
    <LcInfiniteScroll id="broken" next="/fx/frame/down-list" start="manual">
      <li>Broken 1</li>
    </LcInfiniteScroll>,
    <LcInfiniteScroll id="short" next="/fx/frame/short" start="manual">
      <li>Short 1</li>
    </LcInfiniteScroll>,
    <a id="open-dialog" href="/fx/frame/dialog" hx-get="/fx/frame/dialog" hx-target="#modal" hx-swap="innerHTML" hx-preload>
      Open
    </a>,
    <button id="empty-modal" type="button" hx-get="/fx/frame/empty" hx-target="#modal" hx-swap="innerHTML">
      Empty
    </button>,
    <LcModalFrame />,
  ]
    .map((part) => part.toString())
    .join("\n"),
)

// The answers. A lazy frame's is its content; a list's is the same list, a page on.
write("fx/frames/activity.html", <p id="activity-content">Activity loaded</p>)
write("fx/frames/heals.html", <p id="heals-content">Healed</p>)
write(
  "fx/frames/places-2.html",
  <LcInfiniteScroll id="places" next="/fx/frame/places?page=3">
    <li id="place-3">Cafe 3</li>
    <li id="place-4">Cafe 4</li>
  </LcInfiniteScroll>,
)
write(
  "fx/frames/places-3.html",
  <LcInfiniteScroll id="places" next={null}>
    <li id="place-5">Cafe 5</li>
  </LcInfiniteScroll>,
)
write(
  "fx/frames/manual-2.html",
  <LcInfiniteScroll id="manual" next="/fx/frame/manual?page=3">
    <li id="manual-2">Manual 2</li>
    <li id="manual-3">Manual 3</li>
  </LcInfiniteScroll>,
)
write(
  "fx/frames/manual-3.html",
  <LcInfiniteScroll id="manual" next={null}>
    <li id="manual-4">Manual 4</li>
  </LcInfiniteScroll>,
)
write("fx/frames/dialog.html", <LcDialog id="settings" title="Settings" trigger={false} open>Body</LcDialog>)
