import { COMPONENT_PAGES, expect, near, test, visit } from "./support.js"

test.describe("japanese", () => {
  // Tests that fail today, each with the finding that owns the fix. A key is a test title, or a
  // page for the per-page clipping test. Delete the line when the finding is fixed.
  const KNOWN = {
    "a lang=ja passage inside an English page takes the Japanese font stack":
      "ARCH-37: --font-sans switches on html:lang(ja) only, so a lang=ja passage keeps the Latin stack",
  }

  const knownTo = (key) => test.fixme(Boolean(KNOWN[key]), KNOWN[key])

  // Every animation that can end has ended. settled() waits for all of them, and some never
  // end: a spinner, a skeleton, a scroll-driven fade, and in WebKit a transition on an element
  // that is not rendered (inside a closed collapsible), which stays pending.
  const atRest = (page) =>
    page.waitForFunction(() =>
      document.getAnimations().every((animation) => {
        const endless = animation.effect?.getComputedTiming().endTime === Number.POSITIVE_INFINITY
        const scrolled = animation.timeline && !(animation.timeline instanceof DocumentTimeline)
        const unseen = animation.effect?.target && !animation.effect.target.checkVisibility()
        return (
          endless || scrolled || unseen || !["running", "pending"].includes(animation.playState)
        )
      }),
    )

  // Line height as a multiple of the font size, and the tracking in px, of each visible match.
  const measure = (page, selector) =>
    page.evaluate((selector) => {
      return [...document.querySelectorAll(selector)]
        .filter((element) => element.checkVisibility())
        .map((element) => {
          const style = getComputedStyle(element)
          return {
            what: `${element.tagName.toLowerCase()}.${[...element.classList].filter((name) => name.startsWith("text-")).join(".")}`,
            leading: Number.parseFloat(style.lineHeight) / Number.parseFloat(style.fontSize),
            tracking: style.letterSpacing === "normal" ? 0 : Number.parseFloat(style.letterSpacing),
          }
        })
    }, selector)

  test.describe("a page in Japanese", () => {
    // <html lang="ja"> from the first paint, as a Japanese app serves it.
    test.beforeEach(async ({ page }) => {
      await page.addInitScript(() => {
        const set = () => {
          if (!document.documentElement) return false
          document.documentElement.lang = "ja"
          return true
        }
        if (!set())
          new MutationObserver((_, observer) => set() && observer.disconnect()).observe(document, {
            childList: true,
          })
      })
    })

    test("with lang=ja headings run at line-height 1.4 with no negative tracking", async ({
      page,
    }) => {
      knownTo("with lang=ja headings run at line-height 1.4 with no negative tracking")
      await visit(page, "components/foundations")
      const headings = await measure(
        page,
        "[data-example-preview] :is(h1, h2, h3, h4, h5, .lc-heading)",
      )
      expect(headings.length).toBeGreaterThan(0)
      const wrong = headings.filter(
        (heading) => !near(heading.leading, 1.4, 0.005) || heading.tracking < 0,
      )
      expect(wrong).toEqual([])
    })

    test("body text runs at 1.7", async ({ page }) => {
      knownTo("body text runs at 1.7")
      await visit(page, "components/foundations")
      // Running text: the body and small roles, and a paragraph with no role. Labels, captions
      // and eyebrows keep their one-line leading.
      const text = await measure(
        page,
        "[data-example-preview] :is(.lc-text:not(.lc-text--label, .lc-text--caption, .lc-text--eyebrow), p:not([class]))",
      )
      expect(text.length).toBeGreaterThan(0)
      expect(text.filter((passage) => !near(passage.leading, 1.7, 0.005))).toEqual([])
    })

    // A label clips when its control's content is wider than the control. A control that
    // truncates on purpose (text-overflow: ellipsis) is left out, and so is one that already
    // clips in English: this test is about what Japanese sizing adds (the Japanese font stack
    // and 0.02em tracking on the same words).
    const clipped = (page) =>
      page.evaluate(() => {
        const controls =
          "button, a[href], select, summary, label:has(input), [role=button], [role=tab], [role=radio], [role=switch], [role=menuitem], [data-slot=badge]"
        const measureIn = (language) => {
          document.documentElement.lang = language
          return [...document.querySelectorAll(`[data-example-preview] :is(${controls})`)].filter(
            (control) => {
              if (!control.checkVisibility({ visibilityProperty: true })) return false
              const style = getComputedStyle(control)
              if (style.display === "inline" || style.textOverflow === "ellipsis") return false
              return control.scrollWidth > control.clientWidth
            },
          )
        }
        const english = new Set(measureIn("en"))
        return measureIn("ja")
          .filter((control) => !english.has(control))
          .map(
            (control) =>
              `${control.tagName.toLowerCase()} "${control.textContent.trim().replace(/\s+/g, " ").slice(0, 40)}" in ${control.closest("section[id]")?.id ?? "the page"}: content ${control.scrollWidth}px in ${control.clientWidth}px`,
          )
      })

    for (const path of COMPONENT_PAGES) {
      test(`${path}: no control label clips with Japanese text sizing`, async ({ page }) => {
        knownTo(path)
        await visit(page, path)
        await atRest(page)
        expect(await clipped(page)).toEqual([])
      })
    }
  })

  test("a lang=ja passage inside an English page takes the Japanese font stack", async ({
    page,
  }) => {
    knownTo("a lang=ja passage inside an English page takes the Japanese font stack")
    await visit(page, "components/foundations")
    const fonts = await page.evaluate(() => {
      const host = document.querySelector("[data-example-preview]")
      const family = (text, attributes = {}) => {
        const passage = Object.assign(
          document.createElement("p"),
          { textContent: text },
          attributes,
        )
        host.append(passage)
        const family = getComputedStyle(passage).fontFamily
        passage.remove()
        return family
      }
      const stack = family("和文", { style: "font-family: var(--font-japanese)" })
      return {
        page: document.documentElement.lang,
        japanese: stack,
        english: family("English"),
        passage: family("日本語の文章", { lang: "ja" }),
      }
    })
    expect(fonts.page, JSON.stringify(fonts)).not.toBe("ja")
    expect(fonts.english, JSON.stringify(fonts)).not.toBe(fonts.japanese)
    expect(fonts.passage, JSON.stringify(fonts)).toBe(fonts.japanese)
  })
})
