import { expect, test, visit } from "./support.js"

// Arrow keys move along the list and select as they go.
test.describe("tabs keyboard", () => {
  const horizontal = (page) => page.locator("#example-0 [data-example-preview] [role=tab]")

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/tabs")
  })

  test("Arrow Right selects the next horizontal tab", async ({ page }) => {
    await horizontal(page).first().focus()
    await page.keyboard.press("ArrowRight")
    await expect(horizontal(page).nth(1)).toHaveAttribute("aria-selected", "true")
  })

  test("End and Arrow Right wrap to the first tab", async ({ page }) => {
    await horizontal(page).first().focus()
    await page.keyboard.press("End")
    await expect(horizontal(page).last()).toHaveAttribute("aria-selected", "true")
    await page.keyboard.press("ArrowRight")
    await expect(horizontal(page).first()).toHaveAttribute("aria-selected", "true")
  })

  test("Home and Arrow Left wrap to the last tab", async ({ page }) => {
    await horizontal(page).nth(1).focus()
    await page.keyboard.press("Home")
    await expect(horizontal(page).first()).toHaveAttribute("aria-selected", "true")
    await page.keyboard.press("ArrowLeft")
    await expect(horizontal(page).last()).toHaveAttribute("aria-selected", "true")
    await expect(horizontal(page).last()).toBeFocused()
  })

  const removePair = (tab, { panelFirst = false } = {}) =>
    tab.evaluate((element, panelFirst) => {
      const ids = [element.id, element.getAttribute("aria-controls")]
      if (panelFirst) ids.reverse()
      window.Turbo.renderStreamMessage(
        ids.map((id) => `<turbo-stream action="remove" target="${id}"></turbo-stream>`).join(""),
      )
    }, panelFirst)

  test("a stream removing the focused tab selects its successor and keeps one Tab stop @LCUI-144-remove", async ({
    page,
  }) => {
    const tabs = horizontal(page)
    await tabs.first().focus()
    await page.keyboard.press("ArrowRight")
    await expect(tabs.nth(1)).toBeFocused()
    await removePair(tabs.nth(1))
    await expect(tabs).toHaveCount(2)
    await expect(tabs.last()).toBeFocused()
    await expect(tabs.last()).toHaveAttribute("aria-selected", "true")
    await expect(tabs.last()).toHaveAttribute("tabindex", "0")
    await expect(tabs.first()).toHaveAttribute("tabindex", "-1")
    await expect(
      page.locator("#example-0 [data-example-preview] [role=tabpanel]:visible"),
    ).toHaveAttribute("id", await tabs.last().getAttribute("aria-controls"))
    await page.keyboard.press("ArrowRight")
    await expect(tabs.first()).toBeFocused()
    await expect(tabs.first()).toHaveAttribute("aria-selected", "true")
  })

  test("a stream skips a disabled successor without stealing focus from elsewhere @LCUI-144-disabled", async ({
    page,
  }) => {
    const tabs = horizontal(page)
    await tabs.nth(1).click()
    await tabs.last().evaluate((tab) => {
      tab.disabled = true
    })
    const outside = page.locator("#example-1 [data-example-preview] [role=tab]").first()
    await outside.focus()
    await removePair(tabs.nth(1))
    await expect(tabs).toHaveCount(2)
    await expect(tabs.first()).toHaveAttribute("tabindex", "0")
    await expect(tabs.first()).toHaveAttribute("aria-selected", "true")
    await expect(tabs.last()).toHaveAttribute("tabindex", "-1")
    await expect(outside).toBeFocused()
  })

  test("removing the panel first updates the address and announces the fallback once @LCUI-144-panel", async ({
    page,
  }) => {
    const tabs = page.locator("#example-1 [data-example-preview] [role=tab]")
    await tabs.last().click()
    await page.evaluate(() => {
      window.changes = []
      document.addEventListener("lc-tabs:change", ({ detail }) => window.changes.push(detail.value))
    })
    await removePair(tabs.last(), { panelFirst: true })
    await expect(tabs).toHaveCount(1)
    await expect(tabs.first()).toHaveAttribute("aria-selected", "true")
    expect(new URL(page.url()).searchParams.get("section")).toBe("profile")
    expect(await page.evaluate(() => window.changes)).toEqual(["profile"])
  })

  // LAYOUT-8: the server renders its own selected tab; a refresh keeps the reader's.
  test("a morph leaves the selected tab alone", async ({ page }) => {
    await horizontal(page).nth(1).click()
    const kept = await page.evaluate(() => {
      const prevented = (element, attributeName) => {
        const event = new CustomEvent("turbo:before-morph-attribute", {
          bubbles: true,
          cancelable: true,
          detail: { attributeName },
        })
        element.dispatchEvent(event)
        return event.defaultPrevented
      }
      const tab = document.querySelector("#example-0 [role=tab]")
      const panel = document.querySelector("#example-0 [role=tabpanel]")
      return [
        prevented(tab, "aria-selected"),
        prevented(tab, "tabindex"),
        prevented(panel, "hidden"),
        prevented(panel, "class"),
      ]
    })
    expect(kept).toEqual([true, true, true, false])
  })
})

// tab_param: the open tab is written to the address over the current history entry.
test.describe("tabs that keep the open tab in the address", () => {
  test("Choosing a tab sets the parameter without adding a history entry", async ({ page }) => {
    await visit(page, "components/tabs")
    const tabs = page.locator("#example-1 [data-example-preview] [role=tab]")
    const entries = await page.evaluate(() => history.length)
    await tabs.nth(1).click()
    await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true")
    await expect.poll(() => new URL(page.url()).searchParams.get("section")).toBe("billing")
    await tabs.first().click()
    await expect.poll(() => new URL(page.url()).searchParams.get("section")).toBe("profile")
    expect(await page.evaluate(() => history.length)).toBe(entries)
  })
})
