import { expect, tab, test, visit } from "./support.js"

test.describe("copying a field", () => {
  test("Copy still reads the live input and shows success feedback", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" })
    await visit(page, "components/copy_button")
    const stage = page.locator("#example-1 [data-example-preview]")
    await stage.evaluate((stage) => {
      window.copiedValues = []
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText: async (text) => window.copiedValues.push(text) },
      })
      stage.querySelector("input").value = "https://example.test/edited"
    })
    await stage.locator("button").first().click()
    await expect(stage.locator('[data-controller~="lc-copy"]')).toHaveAttribute(
      "data-state",
      "copied",
    )
    expect(await page.evaluate(() => window.copiedValues)).toEqual(["https://example.test/edited"])
  })
})

test.describe("copy button feedback", () => {
  // Replaces the clipboard with one that records what it is given: it succeeds, rejects ("error")
  // or stays unresolved until window.copyTest.resolve() runs ("pending").
  // The confirmation stays until the test ends unless resets is true, so a slow machine cannot
  // let it expire between the press and the check.
  const open = async (page, mode = "success", { resets = false } = {}) => {
    await page.addInitScript((mode) => {
      window.copyTest = { calls: [], mode }
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: {
          async writeText(text) {
            window.copyTest.calls.push(text)
            if (window.copyTest.mode === "error")
              throw new DOMException("Denied", "NotAllowedError")
            if (window.copyTest.mode === "pending") {
              await new Promise((resolve) => {
                window.copyTest.resolve = resolve
              })
            }
          },
        },
      })
    }, mode)
    await visit(page, "components/copy_button")
    if (!resets)
      await page
        .locator('[data-controller~="lc-copy"]')
        .evaluateAll((roots) =>
          roots.forEach((root) => root.setAttribute("data-lc-copy-reset-after-value", "600000")),
        )
    const root = page.locator('#example-0 [data-controller="lc-copy"]').first()
    return { root, button: root.getByRole("button"), status: root.getByRole("status") }
  }
  const setMode = (page, mode) =>
    page.evaluate((mode) => {
      window.copyTest.mode = mode
    }, mode)
  const calls = (page) => page.evaluate(() => window.copyTest.calls)
  // The keyboard moves focus onto the button and presses it; the write is left pending.
  const pressPending = async (page) => {
    const copy = await open(page, "pending")
    await copy.button.focus()
    await tab(page, { shift: true })
    await tab(page)
    await expect(copy.button).toBeFocused()
    await page.keyboard.press("Enter")
    await expect.poll(async () => (await calls(page)).length).toBe(1)
    return copy
  }
  const copied = async (page) => {
    const copy = await open(page)
    await copy.button.click()
    await expect(copy.root).toHaveAttribute("data-state", "copied")
    return copy
  }
  const denied = async (page) => {
    const copy = await open(page, "error")
    await copy.button.click()
    await expect(copy.root).toHaveAttribute("data-state", "error")
    return copy
  }

  test("Copy waits for clipboard success", async ({ page }) => {
    const { root } = await pressPending(page)
    await expect(root).toHaveAttribute("data-state", "idle")
  })

  test("Pending copy exposes busy state", async ({ page }) => {
    const { button } = await pressPending(page)
    await expect(button).toHaveAttribute("aria-busy", "true")
  })

  test("Repeated presses do not duplicate a pending clipboard write", async ({ page }) => {
    const { button } = await pressPending(page)
    await expect(button).toHaveAttribute("aria-busy", "true")
    await button.click()
    expect(await calls(page)).toHaveLength(1)
  })

  test("The clipboard receives the supplied text", async ({ page }) => {
    await copied(page)
    expect((await calls(page))[0]).toBe("https://ui.lostcoords.com")
  })

  test("Copy success is announced", async ({ page }) => {
    const { status } = await copied(page)
    await expect(status).toHaveText("Copied")
  })

  test("Copy feedback preserves keyboard focus", async ({ page }) => {
    const { root, button } = await pressPending(page)
    await page.evaluate(() => window.copyTest.resolve())
    await expect(root).toHaveAttribute("data-state", "copied")
    await expect(button).toBeFocused()
  })

  test("Copy confirmation keeps the button width stable", async ({ page }) => {
    const { root, button } = await open(page)
    const before = await button.boundingBox()
    await button.click()
    await expect(root).toHaveAttribute("data-state", "copied")
    const after = await button.boundingBox()
    expect(
      Math.abs(before.width - after.width),
      `${before.width} then ${after.width}`,
    ).toBeLessThan(1)
  })

  test("The check and label share an animated confirmation state", async ({ page }) => {
    const { root } = await copied(page)
    const confirmation = root.locator('[data-copy-state="copied"]')
    // A visibility transition reads hidden on its first frame.
    await expect(confirmation).toHaveCSS("visibility", "visible")
    await expect(confirmation).toHaveCSS("transition-property", /opacity/)
  })

  test("Confirmation resets automatically", async ({ page }) => {
    const { root, button, status } = await open(page, "success", { resets: true })
    await button.click()
    await expect.poll(async () => (await calls(page)).length).toBe(1)
    await expect(root).toHaveAttribute("data-state", "idle")
    await expect(status).toHaveText("")
  })

  test("Clipboard denial announces failure and manual copying", async ({ page }) => {
    const { status } = await denied(page)
    await expect(status).toContainText("Could not copy")
  })

  test("The retry label keeps the button width stable", async ({ page }) => {
    const { root, button } = await open(page, "error")
    const before = await button.boundingBox()
    await button.click()
    await expect(root).toHaveAttribute("data-state", "error")
    const after = await button.boundingBox()
    expect(
      Math.abs(before.width - after.width),
      `${before.width} then ${after.width}`,
    ).toBeLessThan(1)
  })

  test("A failed copy can be retried immediately", async ({ page }) => {
    const { root, button } = await denied(page)
    await setMode(page, "success")
    await button.click()
    await expect(root).toHaveAttribute("data-state", "copied")
  })

  test("Source copying reads an edited field's current value", async ({ page }) => {
    await open(page)
    const source = page.locator("#example-1 [data-example-preview]")
    await source.getByRole("textbox").fill("https://example.com/edited?x=1&y=2")
    await source.getByRole("button").click()
    await expect
      .poll(async () => (await calls(page)).at(-1))
      .toBe("https://example.com/edited?x=1&y=2")
  })

  test("Icon-only controls provide named actions and announced confirmation", async ({ page }) => {
    await open(page)
    const iconRoot = page.locator('#example-0 [data-controller="lc-copy"]').nth(2)
    await iconRoot.getByRole("button", { name: "Copy link", exact: true }).click()
    await expect(iconRoot.getByRole("status")).toHaveText("Copied")
  })

  test("Disabled copy controls remain native disabled buttons", async ({ page }) => {
    await open(page)
    await expect(
      page.locator('#example-0 [data-controller="lc-copy"]').nth(3).getByRole("button"),
    ).toBeDisabled()
  })
})
