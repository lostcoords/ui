import { expect, ready, test, visit } from "./support.js"

// Japanese text in the kit's fields: what is typed, counted and searched for.

async function fixture(page, html) {
  await visit(page, "components/toast")
  await page.evaluate((html) => {
    const box = document.createElement("div")
    box.id = "fixture"
    box.innerHTML = html
    document.querySelector("main").append(box)
  }, html)
  await ready(page)
}

test.describe("a number field", () => {
  test("takes full-width digits and writes them as ASCII, the caret kept", async ({ page }) => {
    await fixture(page, '<input id="n" inputmode="numeric" pattern="[0-9]*" aria-label="Count">')
    const field = page.locator("#n")
    await field.focus()
    await page.keyboard.insertText("１２３")
    await expect(field).toHaveValue("123")
    await field.evaluate((input) => input.setSelectionRange(1, 1))
    await page.keyboard.insertText("４")
    await expect(field).toHaveValue("1423")
    expect(await field.evaluate((input) => input.selectionStart)).toBe(2)
  })

  test("a decimal field takes a full-width point, and text fields are left alone", async ({
    page,
  }) => {
    await fixture(
      page,
      '<input id="d" inputmode="decimal" aria-label="Rate"><input id="t" aria-label="Note">',
    )
    await page.locator("#d").focus()
    await page.keyboard.insertText("３．５")
    await expect(page.locator("#d")).toHaveValue("3.5")
    await page.locator("#t").focus()
    await page.keyboard.insertText("３．５")
    await expect(page.locator("#t")).toHaveValue("３．５")
  })

  test("waits for a composition to end", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "CDP input methods are Chromium's")
    await fixture(page, '<input id="n" inputmode="numeric" aria-label="Count">')
    const client = await page.context().newCDPSession(page)
    await page.locator("#n").focus()
    await client.send("Input.imeSetComposition", {
      text: "１２",
      selectionStart: 2,
      selectionEnd: 2,
    })
    await expect(page.locator("#n")).toHaveValue("１２")
    await client.send("Input.insertText", { text: "１２" })
    await expect(page.locator("#n")).toHaveValue("12")
  })
})

test.describe("a character count", () => {
  test("counts what a person sees as one character", async ({ page }) => {
    await visit(page, "components/input")
    const count = page.locator("[data-controller~=lc-char-count]").first()
    const field = count.locator("input, textarea").first()
    await field.fill("𠮷野家👨‍👩‍👧🙂")
    await expect(count.locator("output")).toHaveText(/^5\b/)
    await field.fill("かな漢字ｶﾅ")
    await expect(count.locator("output")).toHaveText(/^6\b/)
  })
})

test.describe("numbers and dates", () => {
  test("a file size is written in the page's language, not the browser's", async ({ page }) => {
    await visit(page, "components/toast")
    const sizes = await page.evaluate(async () => {
      const { formatSize } = await import("lostcoords/ui/helpers/files")
      const write = (lang) => {
        document.documentElement.lang = lang
        return formatSize(2.4 * 1024 * 1024)
      }
      return [write("de"), write("ja"), write("en_US")]
    })
    expect(sizes[0]).toBe("2,4 MB")
    expect(sizes[1]).toBe("2.4 MB")
    expect(sizes[2]).toMatch(/^2[.,]4 MB$/)
  })

  test("a date field writes its value in the page's language", async ({ page }) => {
    await visit(page, "components/toast")
    const text = await page.evaluate(async () => {
      const { formatDateValue } = await import("lostcoords/ui/helpers/date_format")
      return formatDateValue("date", "2026-12-13", "ja", "long")
    })
    expect(text).toBe("2026年12月13日")
  })
})
