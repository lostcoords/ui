/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
// What the frame components write for htmx. Conformance holds the markup they share with Rails' Turbo
// frames (shared() takes each host's own attributes out); this holds the attributes that are htmx's.
import { describe, expect, test } from "bun:test"
import { h, LcInfiniteScroll, LcLazyFrame, LcModalFrame } from "./index.ts"

const attribute = (html: string, element: string, name: string) =>
  new RegExp(`<${element}[^>]* ${name}="([^"]*)"`).exec(html)?.[1]

describe("LcLazyFrame", () => {
  test("loads its src when it is revealed and swaps the answer in", () => {
    const html = (<LcLazyFrame id="activity" src="/activity" />).toString()
    expect(html).toContain('id="activity"')
    expect(attribute(html, "div", "hx-get")).toBe("/activity")
    expect(attribute(html, "div", "hx-trigger")).toBe("revealed")
    expect(attribute(html, "div", "hx-swap")).toBe("innerHTML")
    expect(html).toContain('aria-busy="true"')
    expect(html).not.toContain("turbo-frame")
  })

  test("polls with data-lc-poll, which the kit's poller reads", () => {
    expect((<LcLazyFrame id="s" src="/s" poll={15} />).toString()).toContain('data-lc-poll="15s"')
    expect((<LcLazyFrame id="s" src="/s" poll="2m" />).toString()).toContain('data-lc-poll="2m"')
    expect((<LcLazyFrame id="s" src="/s" poll={0.25} />).toString()).toContain(
      'data-lc-poll="250ms"',
    )
    expect((<LcLazyFrame id="s" src="/s" />).toString()).not.toContain("data-lc-poll")
  })
})

describe("LcInfiniteScroll", () => {
  const list = (props: Partial<Parameters<typeof LcInfiniteScroll>[0]> = {}) =>
    (
      <LcInfiniteScroll id="places" next="/places?page=2" {...props}>
        <li>Café</li>
      </LcInfiniteScroll>
    ).toString()

  test("the loader after the items loads the next page as it is revealed", () => {
    const html = list()
    expect(attribute(html, "div", "hx-get")).toBe("/places?page=2")
    expect(html).toContain('hx-trigger="revealed"')
    expect(html).toContain('hx-target="previous"')
    expect(html).toContain('hx-swap="beforeend"')
  })

  test("takes the answer's items, and its loader in place of this one", () => {
    const html = list()
    expect(html).toContain(
      'hx-select="[id=&quot;places&quot;] &gt; [data-slot=&quot;infinite-scroll-items&quot;] &gt; *"',
    )
    expect(html).toContain('hx-select-oob="[id=&quot;places-next&quot;]"')
  })

  test("start manual waits for the press, which the kit sends as lc:next", () => {
    expect(list({ start: "manual" })).toContain('hx-trigger="lc:next"')
  })

  test("the last page has no loader", () => {
    expect(list({ next: null })).not.toContain("hx-get")
  })
})

describe("LcModalFrame", () => {
  test("is the target a link swaps its dialog into", () => {
    const html = (<LcModalFrame />).toString()
    expect(html).toContain('id="modal"')
    expect(html).toContain("data-lc-modal-frame")
    expect(html).not.toContain("turbo-frame")
  })
})
