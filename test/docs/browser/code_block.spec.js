import { expect, test, visit } from "../../browser/support.js"

test.describe("a long example's code", () => {
  const expandButton = '[data-slot="code-block-expand"] button'
  const toggle = (page) => page.locator(`${expandButton}:visible`).first()
  const codeOf = async (page) => {
    const ids = (await toggle(page).getAttribute("aria-controls")).split(" ")
    return page.locator(ids.map((id) => `#${id}:visible`).join(", "))
  }
  const height = (code) => code.evaluate((node) => node.clientHeight)

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/button")
  })

  test("Long examples expand without changing their source", async ({ page }) => {
    await toggle(page).click()
    await expect(toggle(page)).toHaveAttribute("aria-expanded", "true")
  })

  test("Expanded code reveals the clipped lines", async ({ page }) => {
    const code = await codeOf(page)
    const collapsed = await height(code)
    await toggle(page).click()
    await expect.poll(() => height(code)).toBeGreaterThan(collapsed)
  })

  test("Long examples collapse again", async ({ page }) => {
    await toggle(page).click()
    await expect(toggle(page)).toHaveAttribute("aria-expanded", "true")
    await toggle(page).click()
    await expect(toggle(page)).toHaveAttribute("aria-expanded", "false")
  })

  test("the expand button follows the selected host's source length", async ({ page }) => {
    const block = page.locator('[data-slot="code-block"]').filter({
      has: page.locator('[aria-label="Glass over content code"]'),
    })
    const expand = block.locator(expandButton)
    await expect(expand).toBeHidden()
    await block.getByRole("tab", { name: "TypeScript" }).click()
    await expect(expand).toBeVisible()
    await block.getByRole("tab", { name: "Rails" }).click()
    await expect(expand).toBeHidden()
  })
})

test.describe("code block copying", () => {
  // The usage code block of the copy button page, with a clipboard that records what it is given
  // and rejects when the mode is "error".
  const open = async (page, mode = "success") => {
    await page.addInitScript((mode) => {
      window.copyTest = { calls: [], mode }
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: {
          async writeText(text) {
            window.copyTest.calls.push(text)
            if (window.copyTest.mode === "error")
              throw new DOMException("Denied", "NotAllowedError")
          },
        },
      })
    }, mode)
    await visit(page, "components/copy_button")
    const docs = page.locator("#usage [data-controller~='lc-code-block']")
    return { docs, button: docs.getByRole("button", { name: /Copy .* usage/ }) }
  }

  test("Documentation uses the library copy button and copies the exact source", async ({
    page,
  }) => {
    const { docs, button } = await open(page)
    await button.click()
    const source = await docs.locator("pre code:visible").textContent()
    await expect.poll(() => page.evaluate(() => window.copyTest.calls.at(-1))).toBe(source)
  })

  test("Documentation copying failures enable manual source selection", async ({ page }) => {
    const { docs, button } = await open(page, "error")
    await button.click()
    await expect(docs).toHaveAttribute("data-expanded")
  })
})

test.describe("a one-source block on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

  // The language tag and copy chip float over the block's first line: no text of the block may sit under them.
  test("the chip covers none of the code", async ({ page }) => {
    for (const path of ["installation", "installation?host=typescript"]) {
      await visit(page, path)
      const covered = await page.evaluate(() => {
        const found = []
        for (const block of document.querySelectorAll("[data-slot=code-block]")) {
          const actions = block.querySelector("[data-slot=code-block-actions]")
          const code = block.querySelector("[data-slot=code-block-code]")
          if (block.querySelector("[role=tab]") || !actions || !code) continue
          const chip = actions.getBoundingClientRect()
          if (!chip.width) continue
          const words = document.createTreeWalker(code, NodeFilter.SHOW_TEXT)
          while (words.nextNode()) {
            const range = document.createRange()
            range.selectNodeContents(words.currentNode)
            for (const box of range.getClientRects())
              if (box.width && box.bottom > chip.top && box.top < chip.bottom && box.right > chip.left && box.left < chip.right)
                found.push(block.id || words.currentNode.textContent.slice(0, 30))
          }
        }
        return found
      })
      expect(covered, path).toEqual([])
    }
  })
})
