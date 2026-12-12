import { expect, test, visit } from "./support.js"

test.describe("avatar sizes", () => {
  test("Large avatars render larger than the default size", async ({ page }) => {
    await visit(page, "components/avatar")
    const [regular, large] = await page
      .locator("#example-0 .lc-avatar")
      .evaluateAll((avatars) =>
        avatars.slice(0, 2).map((avatar) => avatar.getBoundingClientRect().width),
      )
    expect(large).toBeGreaterThan(regular)
  })
})

test.describe("avatar photo", () => {
  test("a photo paints on the page's fill, so a transparent one shows no initials or colour", async ({
    page,
  }) => {
    await visit(page, "components/avatar")
    const avatar = page.locator("#example-0 .lc-avatar:has(img)")
    const fills = await avatar.evaluate((element) => {
      const photo = element.querySelector("[data-slot=avatar-image]")
      const background = getComputedStyle(document.body).backgroundColor
      return {
        avatar: getComputedStyle(element).backgroundColor,
        photo: getComputedStyle(photo).backgroundColor,
        page: background,
        top: document.elementFromPoint(
          element.getBoundingClientRect().x + 16,
          element.getBoundingClientRect().y + 16,
        ).dataset.slot,
      }
    })
    expect(fills.photo).toBe(fills.avatar)
    expect(fills.photo).toBe(fills.page)
    expect(fills.top).toBe("avatar-image")
  })
})

test.describe("avatar identity colours", () => {
  test("Avatar identities retain color in both themes", async ({ page }) => {
    await visit(page, "components/avatar")
    await expect(page.locator("[data-example-preview] .lc-avatar").first()).toBeVisible()
    // For each theme, the widest gap between colour channels among the example avatars' backgrounds.
    const spreads = await page.evaluate(() => {
      const root = document.documentElement
      const canvas = document.createElement("canvas")
      canvas.width = canvas.height = 1
      const context = canvas.getContext("2d", { willReadFrequently: true })
      root.removeAttribute("data-palette")
      return ["light", "dark"].map((theme) => {
        root.dataset.theme = theme
        return Math.max(
          ...[...document.querySelectorAll("[data-example-preview] .lc-avatar")].map((avatar) => {
            for (const animation of avatar.getAnimations()) animation.finish()
            context.clearRect(0, 0, 1, 1)
            context.fillStyle = getComputedStyle(avatar).backgroundColor
            context.fillRect(0, 0, 1, 1)
            const rgb = [...context.getImageData(0, 0, 1, 1).data].slice(0, 3)
            return Math.max(...rgb) - Math.min(...rgb)
          }),
        )
      })
    })
    expect(spreads[0], "light").toBeGreaterThan(8)
    expect(spreads[1], "dark").toBeGreaterThan(8)
  })
})
