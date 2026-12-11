// A search and an emoji picker start closed. With lazy: true they render data-lc-lazy-controller
// and a page fetches their controllers only once someone reaches for one (helpers/lazy_controllers):
// a press, a focus, a change or search's shortcut. The press or key that asked waits for the
// controller rather than being lost. The emoji page has both: the docs' search in its header and
// the picker in its example pass lazy: true. Without lazy: they start with the page, as in 0.22.0:
// the search page's own examples.
import { expect, test, visit } from "./support.js"

const CONTROLLERS = /\/(lc_search_controller|lc_emoji_picker_controller|catalog_picker)-\w+\.js$/

// The modules the page has fetched or asked to preload, by the names CONTROLLERS matches.
const asked = (page) =>
  page.evaluate((source) => {
    const pattern = new RegExp(source)
    const urls = [
      ...performance.getEntriesByType("resource").map(({ name }) => name),
      ...[...document.querySelectorAll("link[rel=modulepreload]")].map((link) => link.href),
    ]
    return [...new Set(urls.map((url) => new URL(url).pathname.match(pattern)?.[1]))]
      .filter(Boolean)
      .sort()
  }, CONTROLLERS.source)

// Holds back the named controller, as a slow network would, until release() is called.
async function holdBack(page, name) {
  let release
  const released = new Promise((resolve) => {
    release = resolve
  })
  await page.route(new RegExp(`/${name}-\\w+\\.js$`), async (route) => {
    await released
    await route.continue()
  })
  return release
}

const searchDialog = (page) => page.locator("dialog[aria-label='Search documentation']")
const searchTrigger = (page) => page.getByRole("button", { name: "Search docs…" })
const picker = (page) => page.locator("[data-slot=emoji-picker]").first()
const openPanel = (page) => page.locator("dialog.lc-picker-panel[open]:not([data-closing])")
const isApple = (page) =>
  page.evaluate(() =>
    /mac|iphone|ipad|ipod/i.test(
      navigator.userAgentData?.platform || navigator.platform || navigator.userAgent,
    ),
  )

test.describe("without lazy:", () => {
  test("a search starts its controller with the page, which preloads it", async ({ page }) => {
    await visit(page, "components/search")
    const example = page.locator(
      "[data-slot=search]:has(dialog[aria-label='Search the workspace'])",
    )
    await expect(example).toHaveAttribute("data-controller", "lc-search")
    await expect(example).not.toHaveAttribute("data-lc-lazy-controller")
    expect(
      await example.evaluate((element) =>
        Boolean(window.Stimulus.getControllerForElementAndIdentifier(element, "lc-search")),
      ),
    ).toBe(true)
    expect(await asked(page)).toContain("lc_search_controller")
  })
})

test.describe("lazy: true", () => {
  test.beforeEach(async ({ page }) => {
    await visit(page, "components/emoji")
  })

  test("a page with a search and an emoji picker fetches neither controller at load", async ({
    page,
  }) => {
    await expect(searchTrigger(page)).toBeVisible()
    await expect(picker(page)).not.toHaveAttribute("data-controller", /lc-emoji-picker/)
    expect(await asked(page)).toEqual([])
    // The trigger says the shortcut before the controller is there.
    const apple = await isApple(page)
    await expect(searchTrigger(page)).toHaveAttribute(
      "aria-keyshortcuts",
      apple ? "Meta+K" : "Control+K",
    )
    await expect(searchTrigger(page).locator("[data-slot=search-shortcut]")).toHaveText(
      apple ? "⌘ K" : "Ctrl K",
    )
  })

  test("the search shortcut pressed while its controller is on its way opens search once it arrives", async ({
    page,
  }) => {
    const release = await holdBack(page, "lc_search_controller")
    await page.keyboard.press((await isApple(page)) ? "Meta+k" : "Control+k")
    await expect(page.locator("[data-lc-lazy-controller=lc-search]")).toHaveAttribute(
      "data-controller",
      "lc-search",
    )
    expect(await searchDialog(page).evaluate((dialog) => dialog.open)).toBe(false)

    release()
    await expect.poll(() => searchDialog(page).evaluate((dialog) => dialog.open)).toBe(true)
    await expect(page.getByRole("searchbox", { name: "Search documentation" })).toBeFocused()
  })

  test("a press on the search trigger opens search, and its modules are asked for together", async ({
    page,
  }) => {
    await searchTrigger(page).click()
    await expect.poll(() => searchDialog(page).evaluate((dialog) => dialog.open)).toBe(true)
    // The controller and what it imports were preloaded as it started, not one import after another.
    const preloaded = await page.evaluate(() =>
      [...document.querySelectorAll("link[rel=modulepreload]")].map(
        (link) => new URL(link.href).pathname,
      ),
    )
    expect(preloaded.some((path) => /\/lc_search_controller-\w+\.js$/.test(path))).toBe(true)
    expect(preloaded.some((path) => /\/recent_queries-\w+\.js$/.test(path))).toBe(true)
    expect(await asked(page)).toEqual(["lc_search_controller"])
  })

  test("a press on the emoji picker while its controller is on its way opens it once it arrives", async ({
    page,
  }) => {
    const release = await holdBack(page, "lc_emoji_picker_controller")
    await picker(page).locator("[data-slot=emoji-picker-trigger]").click()
    await expect(picker(page)).toHaveAttribute("data-controller", "lc-emoji-picker")
    await expect(openPanel(page)).toHaveCount(0)

    release()
    await expect(openPanel(page)).toBeVisible()
    await expect(openPanel(page).locator("button[data-emoji]").first()).toBeVisible()
  })

  test("a quick choice taken while the picker's controller is on its way is chosen and reported", async ({
    page,
  }) => {
    await page.evaluate(() => {
      window.changes = []
      document.addEventListener("lc-emoji-picker:change", ({ detail }) =>
        window.changes.push(detail.value),
      )
    })
    const release = await holdBack(page, "lc_emoji_picker_controller")
    const choice = picker(page).getByRole("radio", { name: "Kiwi fruit" })
    await picker(page)
      .locator("label", { has: page.getByRole("radio", { name: "Kiwi fruit" }) })
      .click()

    release()
    await expect(choice).toBeChecked()
    await expect.poll(() => page.evaluate(() => window.changes)).toEqual(["🥝"])
  })
})
