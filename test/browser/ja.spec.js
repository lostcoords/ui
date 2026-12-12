import { COMPONENT_PAGES, expect, near, test, visit } from "./support.js"

test.describe("japanese", () => {
  // Tests that fail today, each with the finding that owns the fix. A key is a test title, or a
  // page for the per-page clipping test. Delete the line when the finding is fixed.
  const KNOWN = {}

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
            size: Number.parseFloat(style.fontSize),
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

    // 1.4 up to 22px, 1.3 for 24 to 36px, 1.2 above.
    const headingLeading = (size) => (size <= 22 ? 1.4 : size <= 36 ? 1.3 : 1.2)

    test("with lang=ja headings ease their line height with size and take no negative tracking", async ({
      page,
    }) => {
      knownTo(
        "with lang=ja headings ease their line height with size and take no negative tracking",
      )
      await visit(page, "components/foundations")
      const headings = await measure(
        page,
        "[data-example-preview] :is(h1, h2, h3, h4, h5, .lc-heading)",
      )
      expect(headings.length).toBeGreaterThan(0)
      const wrong = headings.filter(
        (heading) =>
          !near(heading.leading, headingLeading(heading.size), 0.005) || heading.tracking < 0,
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

  test("a lang=ja passage inside an English page takes Japanese type", async ({ page }) => {
    knownTo("a lang=ja passage inside an English page takes Japanese type")
    await visit(page, "components/foundations")
    const fonts = await page.evaluate(() => {
      const host = document.querySelector("[data-example-preview]")
      // Renders html inside host, reads the computed style of its first element matching
      // selector and takes it out again.
      const style = (html, selector = "*") => {
        const box = document.createElement("div")
        box.innerHTML = html
        host.append(box)
        const { fontFamily, letterSpacing, fontSize } = getComputedStyle(
          box.querySelector(selector),
        )
        box.remove()
        return {
          family: fontFamily,
          tracking: Number.parseFloat(letterSpacing) / Number.parseFloat(fontSize),
        }
      }
      return {
        page: document.documentElement.lang,
        japanese: style('<p style="font-family: var(--font-japanese)">和文</p>').family,
        english: style("<p>English</p>").family,
        passage: style('<p lang="ja">日本語の文章</p>'),
        heading: style('<section lang="ja"><h2 class="lc-heading">見出し</h2></section>', "h2")
          .family,
      }
    })
    const told = JSON.stringify(fonts)
    expect(fonts.page, told).not.toBe("ja")
    expect(fonts.english, told).not.toBe(fonts.japanese)
    expect(fonts.passage.family, told).toBe(fonts.japanese)
    expect(fonts.passage.tracking, told).toBeCloseTo(0.02, 3)
    expect(fonts.heading, told).toBe(fonts.japanese)
  })

  // Preflight gives controls `font: inherit` and `letter-spacing: inherit`, which a :where() rule
  // can't outrank.
  test("a form control with lang=ja in an English page takes Japanese type", async ({ page }) => {
    await visit(page, "components/foundations")
    const fonts = await page.evaluate(() => {
      const host = document.querySelector("[data-example-preview]")
      const box = document.createElement("div")
      box.innerHTML =
        '<p style="font-family: var(--font-japanese)">和文</p><button lang="ja">保存</button>' +
        '<input lang="ja"><select lang="ja"><option>一</option></select><textarea lang="ja"></textarea>'
      host.append(box)
      const [japanese, ...controls] = [...box.children].map((element) => {
        const { fontFamily, letterSpacing, fontSize } = getComputedStyle(element)
        return [fontFamily, Number.parseFloat(letterSpacing) / Number.parseFloat(fontSize)]
      })
      box.remove()
      return { japanese: japanese[0], controls }
    })
    const told = JSON.stringify(fonts)
    for (const [family, tracking] of fonts.controls) {
      expect(family, told).toBe(fonts.japanese)
      expect(tracking, told).toBeCloseTo(0.02, 3)
    }
  })
})
