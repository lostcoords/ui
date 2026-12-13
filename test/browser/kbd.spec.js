// engines: chromium: the platform string a page reads (ENGINES=differing leaves it out of WebKit and Firefox)
import { expect, test, visit } from "./support.js"

// The platform a page reads, set before the kit's script runs.
const onPlatform = (page, platform) =>
  page.addInitScript((platform) => {
    Object.defineProperty(navigator, "platform", { get: () => platform })
    Object.defineProperty(navigator, "userAgentData", { get: () => undefined })
  }, platform)

test.describe("keyboard keys", () => {
  const search = (page) => page.locator("#example-0 [data-example-preview] .lc-kbd").first()

  test("a shortcut reads Ctrl K away from Apple platforms", async ({ page }) => {
    await onPlatform(page, "Win32")
    await visit(page, "components/kbd")
    await expect(page.locator("html")).not.toHaveAttribute("data-lc-platform")
    await expect(search(page).locator("[data-slot=kbd-other]")).toBeVisible()
    await expect(search(page).locator("[data-slot=kbd-apple]")).toBeHidden()
    expect(await search(page).evaluate((kbd) => kbd.innerText.replace(/\s+/g, " ").trim())).toBe(
      "Ctrl K",
    )
  })

  test("a shortcut reads ⌘ K on Apple platforms, and says Command", async ({ page }) => {
    await onPlatform(page, "MacIntel")
    await visit(page, "components/kbd")
    await expect(page.locator("html")).toHaveAttribute("data-lc-platform", "apple")
    await expect(search(page).locator("[data-slot=kbd-other]")).toBeHidden()
    await expect(search(page).locator("[data-slot=kbd-apple] [aria-hidden=true]")).toHaveText("⌘")
    await expect(search(page).locator("[data-slot=kbd-apple] .lc-sr-only")).toHaveText("Command")
  })

  test("a keycap scales with the text around it and keeps its edge in forced colours", async ({
    page,
  }) => {
    await page.emulateMedia({ forcedColors: "active" })
    await visit(page, "components/kbd")
    const key = search(page).locator("[data-slot=kbd-key]").last()
    expect(
      Number.parseFloat(await key.evaluate((node) => getComputedStyle(node).borderTopWidth)),
    ).toBeGreaterThan(0)
    const size = await key.evaluate((node) => {
      node.closest("dt").style.fontSize = "2rem"
      return node.getBoundingClientRect().height
    })
    expect(size).toBeGreaterThan(40)
  })
})
