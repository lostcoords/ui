import { axe, COMPONENT_PAGES, expect, test, visit } from "./support.js"

test.describe("axe", () => {
  // Tests a known kit defect fails today, by the finding that owns the fix. A key is a page (its
  // three resting scans) or one whole test title. Delete a line when its finding is fixed.
  const KNOWN = {}

  const CONFIGS = {
    "light 1280": { viewport: { width: 1280, height: 900 }, colorScheme: "light" },
    "dark 1280": { viewport: { width: 1280, height: 900 }, colorScheme: "dark" },
    "light 390 touch": {
      viewport: { width: 390, height: 844 },
      colorScheme: "light",
      hasTouch: true,
    },
  }
  const EXAMPLES = "[data-example-preview]"
  // These specimens render a page shell inside the docs page, so a second main, banner or sidebar
  // on the page is the specimen itself. The landmark rules skip them; every other rule judges them.
  const SHELLS = {
    "components/app_header": `${EXAMPLES} [data-slot=app-header]`,
    "components/docs_shell": `${EXAMPLES} [data-slot=docs-shell]`,
  }
  const LANDMARK_RULES = [
    "landmark-banner-is-top-level",
    "landmark-complementary-is-top-level",
    "landmark-contentinfo-is-top-level",
    "landmark-main-is-top-level",
    "landmark-no-duplicate-banner",
    "landmark-no-duplicate-contentinfo",
    "landmark-no-duplicate-main",
    "landmark-unique",
  ]
  const OPEN = "dialog[open], [popover]:popover-open, [data-open]"
  // A trigger that is wired to open something. A specimen that only shows a trigger's look has
  // aria-haspopup and no action.
  const TRIGGERS = `${EXAMPLES} :is([aria-haspopup][data-action], [popovertarget])`
  // The emoji grid is 1,923 buttons of one kind in nine sections, and axe compares each with its
  // neighbours: the whole grid takes minutes. The first section stands for the other eight.
  const REPEATS = "[data-slot=picker-panel] [data-section] ~ [data-section]"

  const open = async (page, path, theme) => {
    await page.addInitScript((theme) => localStorage.setItem("lostcoords-ui:theme", theme), theme)
    await visit(page, path)
    await atRest(page)
  }
  // settled(), less the animations that never finish: a spinner or a skeleton turns for as long as
  // it shows, a scroll fade follows a scroll position, not the clock, and Firefox never ends one on
  // an element that isn't rendered.
  const atRest = (page) =>
    page.waitForFunction(() =>
      document
        .getAnimations()
        .filter((animation) => animation.timeline instanceof DocumentTimeline)
        .filter((animation) => Number.isFinite(animation.effect?.getComputedTiming().endTime))
        .filter((animation) => animation.effect.target?.checkVisibility() ?? true)
        .every(
          (animation) => animation.playState !== "running" && animation.playState !== "pending",
        ),
    )
  const scanExamples = async (page, path) => {
    const shell = SHELLS[path]
    if (!shell) return axe(page, { include: [EXAMPLES] })
    return [
      ...(await axe(page, { include: [EXAMPLES], disableRules: LANDMARK_RULES })),
      ...(await axe(page, { include: [EXAMPLES], exclude: [shell], rules: LANDMARK_RULES })),
    ]
  }

  // Why it runs in Chromium alone: axe reads the DOM, the ARIA tree and the stylesheet's colours,
  // and none of those differ by engine for the kit's markup, so a scan in WebKit and Firefox found
  // what Chromium's did, three times over (476 s of a 20-minute run). The one engine-dependent
  // fact is colour contrast, which axe takes from computed colours (color-mix, oklch, light-dark):
  // WebKit and Firefox scan it, and only it, on these pages in both schemes.
  const CONTRAST_PAGES = [
    "alert",
    "badge",
    "button",
    "card",
    "field",
    "input",
    "link",
    "menu",
    "progress",
    "radio",
    "select",
    "table",
    "tabs",
    "tag_input",
    "toast",
  ].map((name) => `components/${name}`)

  for (const [config, use] of Object.entries(CONFIGS)) {
    test.describe(config, () => {
      test.use(use)

      for (const path of COMPONENT_PAGES) {
        const title = `${path} has no axe violations (${config})`
        const known = KNOWN[title] ?? KNOWN[path]
        test(title, async ({ page, browserName }) => {
          test.fixme(Boolean(known), known)
          const chromium = browserName === "chromium"
          test.skip(
            !chromium && (config.endsWith("touch") || !CONTRAST_PAGES.includes(path)),
            "axe runs in Chromium; the other engines scan colour contrast on a subset",
          )
          await open(page, path, use.colorScheme)
          const found = chromium
            ? await scanExamples(page, path)
            : await axe(page, { include: [EXAMPLES], rules: ["color-contrast"] })
          expect(found).toEqual([])
        })
      }
    })
  }

  test.describe("open overlays", () => {
    test.use(CONFIGS["light 1280"])

    for (const path of COMPONENT_PAGES) {
      const title = `${path}: open overlays have no axe violations`
      const known = KNOWN[title]
      test(title, async ({ page, browserName }) => {
        test.fixme(Boolean(known), known)
        test.skip(
          browserName !== "chromium",
          "axe runs in Chromium: an overlay's DOM and ARIA don't differ by engine",
        )
        // WebKit on Linux paints in software: a frame with a modal over a docs page takes it about
        // a second, and this test opens and closes every overlay on the page in turn.
        test.slow(browserName === "webkit" && process.platform === "linux", "software painting")
        await open(page, path, "light")
        const violations = []
        for (const trigger of await page.locator(TRIGGERS).all()) {
          if (!(await trigger.isVisible()) || !(await trigger.isEnabled())) continue
          await trigger.click()
          await expect(page.locator(OPEN)).not.toHaveCount(0)
          await atRest(page)
          violations.push(...(await axe(page, { include: [OPEN], exclude: [REPEATS] })))
          await page.keyboard.press("Escape")
          await expect(page.locator(OPEN)).toHaveCount(0)
          await atRest(page)
        }
        expect(violations).toEqual([])
      })
    }
  })

  test.describe("docs chrome", () => {
    test.use(CONFIGS["light 1280"])

    const title = "components/button: the whole page, docs chrome included, has no axe violations"
    const known = KNOWN[title]
    test(title, async ({ page, browserName }) => {
      test.fixme(Boolean(known), known)
      test.skip(
        browserName !== "chromium",
        "axe runs in Chromium: the docs chrome's DOM and ARIA don't differ by engine",
      )
      await open(page, "components/button", "light")
      expect(await axe(page)).toEqual([])
    })
  })
})
