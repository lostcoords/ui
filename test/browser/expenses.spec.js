import { test as base, expect } from "@playwright/test"
import { assertStableLayout } from "../../lib/lostcoords/ui/test/testing.mjs"
import { ready } from "./htmx/support.js"
import { fieldComposition } from "./ime.js"

const test = base.extend({ host: ["turbo", { option: true }] })

async function visit(page, host, theme) {
  await page.setViewportSize({ width: theme === "dark" ? 1440 : 320, height: 760 })
  await page.emulateMedia({
    colorScheme: theme,
    reducedMotion: theme === "dark" ? "reduce" : "no-preference",
  })
  await page.goto(host === "htmx" ? "/expenses.html" : "/components/list_group.html")
  await ready(page)
}

const button = (root, name) => root.getByRole("button", { name, exact: true })

for (const theme of ["light", "dark"]) {
  test(`${theme}: a payer search never submits a query or replaces an expense draft${theme === "light" ? " @LCUI-195-payer" : ""}`, async ({
    page,
    host,
    browserName,
  }) => {
    await visit(page, host, theme)
    await page.evaluate(() => {
      window.saves = []
      document.addEventListener(
        "submit",
        ({ target }) => {
          window.saves.push([...new FormData(target)])
        },
        true,
      )
    })
    await button(page, "Edit for two").click()
    const dialog = page.getByRole("dialog", { name: "Edit expense" })
    await dialog.getByText("Grace", { exact: true }).click()
    await button(dialog, "Save").click()
    await expect(dialog.getByText("Expense saved.")).toBeVisible()
    await dialog.getByRole("button", { name: "Close", exact: true }).last().click()
    await expect(dialog).toHaveCount(0)
    await button(page, "Edit for a group").click()
    const payer = button(dialog, "Sora")
    await payer.press("Enter")
    const search = dialog.getByRole("combobox")
    await expect(search).toBeFocused()
    const queries = []
    const held = Promise.withResolvers()
    const delivered = Promise.withResolvers()
    await page.route("**/combobox/payers.html?*", async (route) => {
      const q = new URL(route.request().url()).searchParams.get("q")
      queries.push(q)
      if (q === "old") await held.promise
      await route.fulfill({
        contentType: "text/html",
        body: `<turbo-frame id="dinner-member-results"><div role="option" data-value="aoi">田中 葵</div></turbo-frame>`,
      })
      if (q === "old") delivered.resolve()
    })
    await search.fill("old")
    await expect.poll(() => queries).toEqual(["old"])
    await button(dialog, "Cancel search").press("Enter")
    held.resolve()
    await delivered.promise
    await expect(payer).toBeFocused()
    const amount = dialog.getByLabel("Amount (¥)")
    await expect(amount).toHaveValue("1280")
    await expect(dialog.locator("[name=payer]")).toHaveValue("sora")

    await payer.press("Enter")
    const ime = await fieldComposition(page, browserName, search)
    await page.clock.install()
    await ime.compose("た")
    await page.clock.fastForward(400)
    expect(queries).toEqual(["old"])
    await ime.commit("田中")
    await expect(dialog.getByRole("option")).toBeVisible()
    await search.press("ArrowDown")
    await search.press("Enter")
    await expect(button(dialog, "田中 葵")).toBeFocused()
    await amount.fill("0")
    await button(dialog, "Save").click()
    await expect(amount).toBeFocused()
    await expect(amount).toHaveAccessibleDescription("Enter at least ¥1 in whole yen.")
    const label = dialog.getByText("Amount (¥)", { exact: true }).last()
    expect((await label.boundingBox()).width).toBeGreaterThan(20)
    const error = dialog.getByText("Enter at least ¥1 in whole yen.")
    expect((await error.boundingBox()).width).toBeGreaterThan(100)
    await amount.fill("1280")
    await button(dialog, "Save").click()
    await expect(dialog.getByText("Expense saved.")).toBeVisible()
    expect(queries).toEqual(["old", "田中"])
    expect(await page.evaluate(() => window.saves)).toEqual(
      ["grace", "aoi", "aoi"].map((payer, i) => [
        ["description", "Dinner at Ichiran"],
        ["amount", i === 1 ? "0" : "1280"],
        ["payer", payer],
      ]),
    )
  })

  test(`${theme}: a split keeps later edits and restores exactly one removed share${theme === "light" ? " @LCUI-196-split" : ""}`, async ({
    page,
    host,
  }) => {
    await visit(page, host, theme)
    const split = page.locator('[data-controller="expense-split"]')
    await split.scrollIntoViewIfNeeded()
    await split.evaluate((element) => {
      const app = window.Stimulus.getControllerForElementAndIdentifier(element, "expense-split")
      window.requests = []
      app.persist = (data) =>
        new Promise((_, reject) => {
          window.requests.push([...data])
          window.failSave = reject
        })
    })
    await button(split, "Save split").click()
    await expect(split.getByText("Saving…")).toBeVisible()
    await button(split, "Add person").click()
    const person = split.getByLabel("Person 4", { exact: true })
    await expect(person).toBeFocused()
    await person.fill("Yuki")
    const yen = split.getByLabel("Yen for person 4")
    await yen.fill("320")
    await yen.press("ArrowLeft")
    await page.evaluate(() => window.failSave())
    await expect(split.getByText(/Couldn’t save/)).toBeVisible()
    await expect(yen).toBeFocused()
    expect(await yen.evaluate((input) => input.selectionStart)).toBe(2)
    await expect(split.locator("output")).toHaveText("¥1,600")
    const remove = button(split, "Remove person 2")
    await remove.focus()
    // Pause the closing row to force Undo to arrive before animationend.
    if (theme === "light") {
      await split.evaluate((root) =>
        root.addEventListener(
          "click",
          () => {
            const row = root.querySelector("li[inert]")
            for (const animation of row.getAnimations()) animation.pause()
          },
          { once: true },
        ),
      )
    }
    await assertStableLayout(
      page,
      async () => {
        await remove.press("Enter")
        await expect(button(split, "Remove person 3")).toBeFocused()
        await expect(split.locator("output")).toHaveText("¥1,200")
        if (theme === "light") {
          const leaving = split.locator("li[inert]")
          await expect(leaving).toHaveCount(1)
          expect(await leaving.evaluate((row) => getComputedStyle(row).maxHeight)).toMatch(
            /^\d+px$/,
          )
        } else await expect(split.locator("li")).toHaveCount(3)
        await ready(page)
        await button(page, "Undo").press("Enter")
        await expect(split.getByLabel("Person 2", { exact: true })).toBeFocused()
      },
      { elements: ['[data-action="expense-split#add"]'], scroll: false },
    )
    await expect(split.locator("output")).toHaveText("¥1,600")
    expect(
      await split.locator("li").evaluateAll((rows) => rows.map((row) => row.id.split("-").at(-1))),
    ).toEqual(["0", "1", "2", "3"])
    expect(await page.evaluate(() => window.requests)).toEqual([
      [
        ["name[0]", "Ada"],
        ["yen[0]", "480"],
        ["name[1]", "Grace"],
        ["yen[1]", "400"],
        ["name[2]", "Sora"],
        ["yen[2]", "400"],
      ],
    ])
  })
}

test("a restored split accepts another person after a middle or last removal", async ({
  page,
  host,
}) => {
  await visit(page, host, "dark")
  const split = page.locator('[data-controller="expense-split"]')
  for (const [removeIds, newLabel] of [
    [[2], 4],
    [[1, 3, 4], 1],
  ]) {
    for (const id of removeIds) await button(split, `Remove person ${id}`).click()
    await expect(split.locator("li")).toHaveCount(newLabel === 4 ? 2 : 0)
    await split.evaluate((root) => root.replaceWith(root.cloneNode(true)))
    await ready(page)
    await button(split, "Add person").click()
    await expect(split.getByLabel(`Person ${newLabel}`, { exact: true })).toBeFocused()
    const ids = await split.locator("li").evaluateAll((rows) => rows.map((row) => row.id))
    expect(new Set(ids).size).toBe(ids.length)
  }
})
