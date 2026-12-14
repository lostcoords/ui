import { expect, test, visit } from "./support.js"

test.describe("a tag input", () => {
  const root = (page) => page.locator("#example-0 .lc-tag-input")
  const field = (page) => page.getByRole("combobox", { name: "Tags" })
  const tags = (page) => root(page).locator("[data-slot=tag-input-tags] [data-slot=tag-input-text]")
  const status = (page) => root(page).locator("[data-slot=tag-input-status]")
  // What the tag input submits, read from a form put around it.
  const submitted = (page) =>
    root(page).evaluate((node) => {
      let form = node.closest("form")
      if (!form) {
        form = document.createElement("form")
        node.before(form)
        form.append(node)
      }
      return new FormData(form).getAll("place[tags][]")
    })

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/tag_input")
  })

  test("until it is reached, the comma field submits the tags", async ({ page }) => {
    await expect(root(page).locator("[data-slot=tag-input-fallback]")).toBeHidden()
    expect(await submitted(page)).toEqual(["Wi-Fi, Quiet"])
    await field(page).focus()
    expect(await submitted(page)).toEqual(["Wi-Fi", "Quiet"])
  })

  test("native reset restores the original chips and submitted values @LCUI-140-tags", async ({
    page,
  }) => {
    await field(page).press("Backspace")
    await field(page).fill("Garden")
    await field(page).press("Enter")
    expect(await submitted(page)).toEqual(["Wi-Fi", "Garden"])
    await field(page).evaluate((input) => {
      input.form.addEventListener("reset", (event) => event.preventDefault(), { once: true })
      input.form.reset()
    })
    expect(await submitted(page)).toEqual(["Wi-Fi", "Garden"])
    // A native click can run microtasks before the next document listener cancels.
    await field(page).evaluate((input) => {
      const button = document.createElement("button")
      button.type = "reset"
      button.textContent = "Reset tags"
      input.form.append(button)
      document.addEventListener("reset", (event) => event.preventDefault(), { once: true })
    })
    await page.getByRole("button", { name: "Reset tags" }).click()
    expect(await submitted(page)).toEqual(["Wi-Fi", "Garden"])
    await expect(tags(page)).toHaveText(["Wi-Fi", "Garden"])

    await field(page).evaluate((input) => input.form.reset())
    expect(await submitted(page)).toEqual(["Wi-Fi", "Quiet"])
    await expect(tags(page)).toHaveText(["Wi-Fi", "Quiet"])
    await expect(status(page)).toBeEmpty()
  })

  test("Enter and a comma add tags, each submitted on its own", async ({ page }) => {
    await field(page).fill("Terrace")
    await field(page).press("Enter")
    await field(page).pressSequentially("Open late,Power outlets,")
    await expect(tags(page)).toHaveText(["Wi-Fi", "Quiet", "Terrace", "Open late", "Power outlets"])
    await expect(field(page)).toHaveValue("")
    await expect(status(page)).toHaveText("Added Power outlets")
    expect(await submitted(page)).toEqual([
      "Wi-Fi",
      "Quiet",
      "Terrace",
      "Open late",
      "Power outlets",
    ])
  })

  test("a tag already there, or past the most it takes, is refused and read out", async ({
    page,
  }) => {
    await field(page).fill("quiet")
    await field(page).press("Enter")
    await expect(status(page)).toHaveText("quiet is already in the list")
    await field(page).pressSequentially("a,b,c,d,")
    await expect(tags(page)).toHaveText(["Wi-Fi", "Quiet", "a", "b", "c"])
    await expect(status(page)).toHaveText("You can add 5 at most")
  })

  test("Backspace in the empty field and a chip's button remove a tag", async ({ page }) => {
    await field(page).focus()
    await page.keyboard.press("Backspace")
    await expect(tags(page)).toHaveText(["Wi-Fi"])
    await expect(status(page)).toHaveText("Removed Quiet")
    await root(page).getByRole("button", { name: "Remove Wi-Fi" }).click()
    await expect(tags(page)).toHaveCount(0)
    await expect(field(page)).toBeFocused()
    expect(await submitted(page)).toEqual([])
  })

  test("a pasted list adds each item", async ({ page, browserName }) => {
    test.skip(
      browserName === "firefox",
      "Firefox's ClipboardEvent takes no clipboardData from a script",
    )
    await field(page).focus()
    await field(page).evaluate((input) => {
      const data = new DataTransfer()
      data.setData("text/plain", "Terrace\nOpen late, Quiet")
      input.dispatchEvent(
        new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }),
      )
    })
    await expect(tags(page)).toHaveText(["Wi-Fi", "Quiet", "Terrace", "Open late"])
    await expect(status(page)).toHaveText("Added Terrace, Open late Quiet is already in the list")
  })

  // A datalist pick arrives as an input event that typing never sends.
  test("a picked suggestion adds itself", async ({ page }) => {
    await field(page).focus()
    await field(page).evaluate((input) => {
      input.value = "Power outlets"
      input.dispatchEvent(new Event("input", { bubbles: true }))
    })
    await expect(tags(page)).toHaveText(["Wi-Fi", "Quiet", "Power outlets"])
    await expect(field(page)).toHaveValue("")
  })

  test("what is typed and not yet added goes with the form", async ({ page }) => {
    await field(page).fill("Terrace")
    const values = await root(page).evaluate((node) => {
      const form = document.createElement("form")
      node.before(form)
      form.append(node)
      let values = null
      form.addEventListener("submit", (event) => {
        event.preventDefault()
        values = new FormData(form).getAll("place[tags][]")
      })
      form.requestSubmit()
      return values
    })
    expect(values).toEqual(["Wi-Fi", "Quiet", "Terrace"])
  })

  // A form's scripts (unsaved changes, autosubmit, live validation) hear the tags change.
  test("adding and removing a tag dispatch input and change from its hidden field", async ({
    page,
  }) => {
    await page.evaluate(() => {
      window.heard = []
      for (const type of ["input", "change"])
        document.addEventListener(type, ({ target }) => {
          if (target.type === "hidden") window.heard.push(`${type} ${target.name}`)
        })
    })
    await field(page).fill("Terrace")
    await field(page).press("Enter")
    await root(page).getByRole("button", { name: "Remove Quiet" }).click()
    // A refused tag changes nothing.
    await field(page).fill("wi-fi")
    await field(page).press("Enter")
    await expect(status(page)).toHaveText("wi-fi is already in the list")
    expect(await page.evaluate(() => window.heard)).toEqual([
      "input place[tags][]",
      "change place[tags][]",
      "input place[tags][]",
      "change place[tags][]",
    ])
    await expect(root(page)).toHaveAttribute("data-lc-value", '["Wi-Fi","Quiet"]')
  })

  test("a remove button is a touch-sized target on a touch screen", async ({ browser }) => {
    const context = await browser.newContext({
      hasTouch: true,
      isMobile: true,
      viewport: { width: 390, height: 844 },
    })
    const page = await context.newPage()
    await visit(page, "components/tag_input")
    const reach = await root(page)
      .getByRole("button", { name: "Remove Wi-Fi" })
      .evaluate((button) => {
        const layer = getComputedStyle(button, "::before")
        return [Number.parseFloat(layer.width), Number.parseFloat(layer.height)]
      })
    expect(Math.min(...reach)).toBeGreaterThanOrEqual(44)
    await context.close()
  })
})

test.describe("a tag input without JavaScript", () => {
  test.use({ javaScriptEnabled: false })

  test("is one comma field holding the tags", async ({ page }) => {
    await page.goto("/components/tag_input.html")
    const fallback = page.locator("#example-0 [data-slot=tag-input-fallback]")
    await expect(fallback).toBeVisible()
    await expect(fallback).toHaveValue("Wi-Fi, Quiet")
    await expect(fallback).toHaveAccessibleName("Tags")
    await expect(page.locator("#example-0 [data-slot=tag-input-field]")).toBeHidden()
    await expect(page.locator("#example-0 [data-slot=tag-input-tag]").first()).toBeHidden()
  })
})
