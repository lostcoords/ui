import { axe, COMPONENT_PAGES, expect, test, visit } from "./support.js"

test.describe("axe", () => {
  // Tests a known kit defect fails today, by the finding that owns the fix. A key is a page (its
  // three resting scans) or one whole test title. Delete a line when its finding is fixed.
  const KNOWN = {
    "components/avatar": "QUALITY-1: lc_avatar has no default fill",
    "components/button":
      "QUALITY-1: lc_avatar has no default fill (the lc_avatar_class span in the Account icon button)",
    "components/list_group": "QUALITY-1: lc_avatar has no default fill",
    "components/dock: open overlays have no axe violations":
      "LAYOUT-13: the dock menu's scrim is a labelled button inside role=menu",
    "components/button: the whole page, docs chrome included, has no axe violations":
      "QUALITY-3: the lc_search trigger's aria-label hides its visible text; QUALITY-1: lc_avatar has no default fill",
  }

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
    "components/sidebar": `${EXAMPLES} [data-slot=sidebar]`,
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
  const REPEATS = "[data-lc-emoji-picker-target=popover] [data-section] ~ [data-section]"

  const open = async (page, path, theme) => {
    await page.addInitScript((theme) => localStorage.setItem("lostcoords-ui:theme", theme), theme)
    await visit(page, path)
    await atRest(page)
  }
  // settled(), less the animations that never finish: a spinner or a skeleton turns for as long as
  // it shows, and a scroll fade follows a scroll position, not the clock.
  const atRest = (page) =>
    page.waitForFunction(() =>
      document
        .getAnimations()
        .filter((animation) => animation.timeline instanceof DocumentTimeline)
        .filter((animation) => Number.isFinite(animation.effect?.getComputedTiming().endTime))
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

  for (const [config, use] of Object.entries(CONFIGS)) {
    test.describe(config, () => {
      test.use(use)

      for (const path of COMPONENT_PAGES) {
        const title = `${path} has no axe violations (${config})`
        const known = KNOWN[title] ?? KNOWN[path]
        test(title, async ({ page }) => {
          test.fixme(Boolean(known), known)
          await open(page, path, use.colorScheme)
          expect(await scanExamples(page, path)).toEqual([])
        })
      }
    })
  }

  test.describe("open overlays", () => {
    test.use(CONFIGS["light 1280"])

    for (const path of COMPONENT_PAGES) {
      const title = `${path}: open overlays have no axe violations`
      const known = KNOWN[title]
      test(title, async ({ page }) => {
        test.fixme(Boolean(known), known)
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
    test(title, async ({ page }) => {
      test.fixme(Boolean(known), known)
      await open(page, "components/button", "light")
      expect(await axe(page)).toEqual([])
    })
  })
})
