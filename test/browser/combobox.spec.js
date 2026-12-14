import {
  axe,
  expect,
  reportRequests,
  requestFailures,
  requestToasts,
  test,
  visit,
} from "./support.js"

// The cafes the docs' static results page lists, and the element a response must carry.
const CAFES = [
  ["Kohi Kobo", "Kanda"],
  ["Komorebi Coffee", "Kichijoji"],
  ["Glitch Coffee", "Jimbocho"],
  ["Fuglen", "Tomigaya"],
]
const frame = (cafes) =>
  `<turbo-frame id="cafe-results">${cafes
    .map(
      ([name, area]) =>
        `<div class="lc-combobox-option" data-slot="combobox-option" data-value="${name}" role="option" aria-selected="false"><span data-slot="combobox-option-text"><span data-slot="combobox-option-label">${name}</span><span data-slot="combobox-option-detail">${area}</span></span></div>`,
    )
    .join("")}</turbo-frame>`

const payer = (page) =>
  page.locator("input[role=combobox]").and(page.getByRole("combobox", { name: "Paid by" }))
const payerValue = (page) => page.locator('input[type=hidden][name="expense[payer_id]"]')
const cafe = (page) => page.getByRole("combobox", { name: "Cafe", exact: true })
const listbox = (page, name) => page.getByRole("listbox", { name, exact: true })
const options = (page, name) => listbox(page, name).getByRole("option")

// The standalone examples have no form of their own.
const wrapInForm = (field) =>
  field.evaluate((input) => {
    const root = input.closest(".lc-combobox")
    const form = document.createElement("form")
    root.before(form)
    form.append(root)
  })

test.describe("combobox", () => {
  test("a native reset button clears the unsaved warning after a choice @LCUI-128-unsaved", async ({
    page,
  }) => {
    await visit(page, "components/field")
    const form = page.locator("form[data-lc-warn-unsaved][data-lc-draft]")
    const owner = form.getByRole("combobox", { name: "Owner" })
    await form.evaluate((element) => {
      const button = document.createElement("button")
      button.type = "reset"
      button.textContent = "Reset owner"
      element.append(button)
    })
    await owner.fill("yuki")
    await owner.press("ArrowDown")
    await owner.press("Enter")
    await expect(form).toHaveAttribute("data-lc-dirty")
    await form.getByRole("button", { name: "Reset owner" }).click()
    await expect(owner).toHaveValue("")
    await expect(form).not.toHaveAttribute("data-lc-dirty")
  })

  test.describe("with choices", () => {
    test.beforeEach(async ({ page }) => {
      await visit(page, "components/combobox")
    })

    test("The field replaces the native select and shows the chosen label", async ({ page }) => {
      await expect(payer(page)).toBeVisible()
      await expect(payer(page)).toHaveValue("Sam Kim")
      await expect(payerValue(page)).toHaveValue("2")
      await expect(payerValue(page)).toBeEnabled()
      await expect(page.locator("select[name='expense[payer_id]']")).toBeHidden()
      await expect(page.locator("select[name='expense[payer_id]']")).toBeDisabled()
      await expect(payer(page)).toHaveAttribute("aria-expanded", "false")
    })

    test("reset restores the payer the form shows and submits without announcing a change @LCUI-128-label", async ({
      page,
    }) => {
      const field = payer(page)
      await wrapInForm(field)
      await field.fill("yu")
      await field.press("ArrowDown")
      await field.press("Enter")
      await expect(payerValue(page)).toHaveValue("3")
      await field.fill("al")
      await field.press("ArrowDown")
      await field.evaluate(({ form }) => {
        window.changes = []
        for (const type of ["input", "change", "lc-combobox:change"])
          form.addEventListener(type, () => window.changes.push(type))
        form.reset()
      })
      await expect(field).toHaveValue("Sam Kim")
      expect(await field.evaluate(({ form }) => new FormData(form).get("expense[payer_id]"))).toBe(
        "2",
      )
      await expect(payerValue(page)).toHaveAttribute("data-lc-label", "Sam Kim")
      expect(await page.evaluate(() => window.changes)).toEqual([])
      await expect(page.locator("main [data-slot=combobox-status]").first()).toBeEmpty()
      await expect(field).toHaveAttribute("aria-expanded", "false")
      await expect(field).not.toHaveAttribute("aria-activedescendant")
      await field.press("ArrowDown")
      await expect(options(page, "Paid by")).toHaveCount(4)
      await expect(
        listbox(page, "Paid by").locator("[aria-selected=true][data-highlighted]"),
      ).toContainText("Sam Kim")
    })

    test("Typing filters the options, the arrows mark one and Enter chooses it", async ({
      page,
    }) => {
      await payer(page).fill("")
      const changes = page.evaluate(
        () =>
          new Promise((resolve) =>
            document.addEventListener(
              "lc-combobox:change",
              ({ detail: { value, label } }) => resolve({ value, label }),
              { once: true },
            ),
          ),
      )
      await payer(page).pressSequentially("yu")
      await expect(payer(page)).toHaveAttribute("aria-expanded", "true")
      await expect(options(page, "Paid by").filter({ visible: true })).toHaveText([/Yuki Tanaka/])
      await expect(page.locator("main [data-slot=combobox-status]").first()).toHaveText("1 option")

      await payer(page).press("ArrowDown")
      const marked = options(page, "Paid by").filter({ hasText: "Yuki Tanaka" })
      await expect(marked).toHaveAttribute("data-highlighted", "")
      await expect(payer(page)).toHaveAttribute(
        "aria-activedescendant",
        (await marked.getAttribute("id")) ?? "",
      )
      await payer(page).press("Enter")

      await expect(payer(page)).toHaveValue("Yuki Tanaka")
      await expect(payerValue(page)).toHaveValue("3")
      await expect(payer(page)).toHaveAttribute("aria-expanded", "false")
      await expect(payer(page)).not.toHaveAttribute("aria-activedescendant")
      expect(await changes).toEqual({ value: "3", label: "Yuki Tanaka" })
      // The list has closed, so it is out of the accessibility tree.
      await expect(page.locator("#example-0-payer-listbox [data-value='3']")).toHaveAttribute(
        "aria-selected",
        "true",
      )
    })

    // A form's scripts (unsaved changes, autosubmit, live validation) hear the value change, and
    // a draft keeps the label with it.
    test("A choice dispatches input and change from the hidden field, which keeps its label", async ({
      page,
    }) => {
      await page.evaluate(() => {
        window.heard = []
        for (const type of ["input", "change"])
          document.addEventListener(type, ({ target }) => {
            if (target.type === "hidden") window.heard.push(`${type} ${target.name}`)
          })
      })
      await expect(page.locator("#example-0 .lc-combobox")).toHaveAttribute(
        "data-lc-value",
        '["2"]',
      )
      await expect(payerValue(page)).toHaveAttribute("data-lc-label", "Sam Kim")
      await payer(page).click()
      await options(page, "Paid by").filter({ hasText: "Alex Lee" }).click()
      await expect(payerValue(page)).toHaveValue("1")
      await expect(payerValue(page)).toHaveAttribute("data-lc-label", "Alex Lee")
      expect(await page.evaluate(() => window.heard)).toEqual([
        "input expense[payer_id]",
        "change expense[payer_id]",
      ])
    })

    test("Japanese keywords and full-width text match", async ({ page }) => {
      await payer(page).fill("田中")
      await expect(options(page, "Paid by").filter({ visible: true })).toHaveText([/Yuki Tanaka/])
      await payer(page).fill("ＳＡＭ")
      await expect(options(page, "Paid by").filter({ visible: true })).toHaveText([/Sam Kim/])
    })

    test("Home and End move to the first and last option; the arrows stop at the ends", async ({
      page,
    }) => {
      await payer(page).fill("")
      await expect(payer(page)).toHaveAttribute("aria-expanded", "false")
      const marked = listbox(page, "Paid by").locator("[data-highlighted]")
      await payer(page).press("ArrowDown")
      await expect(options(page, "Paid by").filter({ visible: true })).toHaveCount(4)
      await expect(marked).toHaveText(/Alex Lee/)
      await payer(page).press("End")
      await expect(marked).toHaveText(/María García/)
      await payer(page).press("ArrowDown")
      await expect(marked).toHaveText(/María García/)
      await payer(page).press("Home")
      await expect(marked).toHaveText(/Alex Lee/)
      await payer(page).press("ArrowUp")
      await expect(marked).toHaveText(/Alex Lee/)
    })

    test("ArrowDown on a closed field opens it on the chosen option", async ({ page }) => {
      await payer(page).focus()
      await payer(page).press("ArrowDown")
      await expect(payer(page)).toHaveAttribute("aria-expanded", "true")
      await expect(listbox(page, "Paid by").locator("[data-highlighted]")).toHaveText(/Sam Kim/)
    })

    test("refiltering after no matches highlights the chosen option on the first arrow", async ({
      page,
    }) => {
      await payer(page).fill("zzz")
      await page.keyboard.press("Tab")
      await page.keyboard.press("Shift+Tab")
      await payer(page).press("ArrowDown")
      const chosen = listbox(page, "Paid by").locator("[aria-selected=true]")
      await expect(chosen).toHaveText(/Sam Kim/)
      await expect(payerValue(page)).toHaveValue("2")
      await expect(chosen).toHaveAttribute("data-highlighted", "")
      await expect(payer(page)).toHaveAttribute(
        "aria-activedescendant",
        (await chosen.getAttribute("id")) ?? "",
      )
    })

    test("Escape closes the list, then clears the field", async ({ page }) => {
      await payer(page).fill("a")
      await expect(payer(page)).toHaveAttribute("aria-expanded", "true")
      await payer(page).press("Escape")
      await expect(payer(page)).toHaveAttribute("aria-expanded", "false")
      await expect(payer(page)).toHaveValue("a")
      await payer(page).press("Escape")
      await expect(payer(page)).toHaveValue("")
      await expect(payerValue(page)).toHaveValue("")
    })

    test("Tab chooses nothing, and the field goes back to the chosen label", async ({ page }) => {
      await payer(page).fill("alex")
      await payer(page).press("ArrowDown")
      await payer(page).press("Tab")
      await expect(payer(page)).toHaveAttribute("aria-expanded", "false")
      await expect(payer(page)).toHaveValue("Sam Kim")
      await expect(payerValue(page)).toHaveValue("2")
    })

    test("A click on an option chooses it and keeps focus in the field", async ({ page }) => {
      await payer(page).fill("al")
      await options(page, "Paid by").filter({ hasText: "Alex Lee" }).click()
      await expect(payer(page)).toHaveValue("Alex Lee")
      await expect(payerValue(page)).toHaveValue("1")
      await expect(payer(page)).toBeFocused()
    })

    test("A choice's change carries the option and its own data-*", async ({ page }) => {
      const change = page.evaluate(
        () =>
          new Promise((resolve) =>
            document.addEventListener(
              "lc-combobox:change",
              ({ detail: { option, ...detail } }) =>
                resolve({ ...detail, option: option?.getAttribute("role") }),
              { once: true },
            ),
          ),
      )
      await payer(page).fill("yu")
      await options(page, "Paid by").filter({ hasText: "Yuki Tanaka" }).click()
      expect(await change).toEqual({
        value: "3",
        label: "Yuki Tanaka",
        option: "option",
        data: { email: "yuki@example.com" },
      })

      // Emptying the field is no option's doing.
      const cleared = page.evaluate(
        () =>
          new Promise((resolve) =>
            document.addEventListener(
              "lc-combobox:change",
              ({ detail: { option, data } }) => resolve({ option, data }),
              { once: true },
            ),
          ),
      )
      await payer(page).fill("")
      expect(await cleared).toEqual({ option: null, data: {} })
    })

    test("A query that matches nothing says so", async ({ page }) => {
      await payer(page).fill("zzz")
      const note = page.locator("main [data-slot=combobox-empty]:visible")
      await expect(note).toHaveText("No matches")
      await expect(page.locator("main [data-slot=combobox-status]").first()).toHaveText(
        "No matches",
      )
    })

    // An input method's keys and its unfinished text belong to it: Enter that commits a
    // conversion chooses nothing, and the list filters once the text is committed.
    test("Keys and text during an IME composition are left to it", async ({ page }) => {
      await payer(page).fill("a")
      await payer(page).press("ArrowDown")
      await payer(page).evaluate((input) => {
        input.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }))
        input.value = "た"
        input.dispatchEvent(new InputEvent("input", { bubbles: true, isComposing: true }))
        input.dispatchEvent(
          new KeyboardEvent("keydown", { key: "Enter", bubbles: true, isComposing: true }),
        )
      })
      await expect(payerValue(page)).toHaveValue("2")
      await expect(options(page, "Paid by").filter({ visible: true })).toHaveCount(4)
      await payer(page).evaluate((input) => {
        input.value = "田"
        input.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true, data: "田" }))
      })
      await expect(options(page, "Paid by").filter({ visible: true })).toHaveText([/Yuki Tanaka/])
    })

    test("Several choices are chips that remove", async ({ page }) => {
      const split = page.getByRole("combobox", { name: "Split between" })
      const chips = page.locator("main [data-slot=combobox-chip]")
      const sent = () =>
        page
          .locator("input[type=hidden][name='expense[member_ids][]']:not(:disabled)")
          .evaluateAll((inputs) => inputs.map((input) => input.value))
      await expect(chips).toHaveCount(2)
      await expect(page.locator("#example-2-split-listbox")).toHaveAttribute(
        "aria-multiselectable",
        "true",
      )

      await split.fill("yuki")
      await split.press("ArrowDown")
      await split.press("Enter")
      await expect(chips).toHaveCount(3)
      await expect(split).toHaveValue("")
      expect(await sent()).toEqual(["1", "2", "3", ""])

      await page.getByRole("button", { name: "Remove Alex Lee" }).click()
      await expect(chips).toHaveText(["Sam Kim", "Yuki Tanaka"])
      await expect(split).toBeFocused()
      await split.press("Backspace")
      await expect(chips).toHaveText(["Sam Kim"])
      expect(await sent()).toEqual(["2", ""])
    })

    test("reset puts back the original chips even after a draft replaces them @LCUI-128-chips", async ({
      page,
    }) => {
      const field = page.getByRole("combobox", { name: "Split between" })
      const sent = () =>
        field.evaluate(({ form }) => new FormData(form).getAll("expense[member_ids][]"))
      await wrapInForm(field)
      await field.evaluate(async (input) => {
        const { restoreDraft } = await import("lostcoords/ui/helpers/hidden_value")
        restoreDraft(input.closest(".lc-combobox"), [["3", "Yuki Tanaka"]])
      })
      expect(await sent()).toEqual(["3", ""])
      await field.evaluate(({ form }) => {
        form.addEventListener("reset", (event) => event.preventDefault(), { once: true })
        form.reset()
      })
      expect(await sent()).toEqual(["3", ""])
      await field.evaluate(({ form }) => form.reset())
      expect(await sent()).toEqual(["1", "2", ""])
      await expect(page.locator("main [data-slot=combobox-chip]")).toHaveText([
        "Alex Lee",
        "Sam Kim",
      ])
      await field.press("ArrowDown")
      await expect(
        listbox(page, "Split between").getByRole("option", { selected: true }),
      ).toHaveText(["Alex Lee", "Sam Kim"])
    })

    test("Free text is kept and sent as the value", async ({ page }) => {
      const category = page.getByRole("combobox", { name: "Category" })
      const value = page.locator("input[type=hidden][name='expense[category]']")
      await wrapInForm(category)
      await category.fill("Snacks")
      await category.press("Tab")
      await expect(category).toHaveValue("Snacks")
      await expect(value).toHaveValue("Snacks")
      await category.fill("tra")
      await category.press("ArrowDown")
      await category.press("Enter")
      await expect(value).toHaveValue("Travel")
      await category.evaluate(({ form }) => form.reset())
      await expect(value).toHaveValue("")
      await expect(category).toHaveValue("")
    })

    test("The open list has no axe violations", async ({ page }) => {
      await payer(page).fill("a")
      await payer(page).press("ArrowDown")
      expect(await axe(page, { include: ["main .lc-combobox", "[popover]:popover-open"] })).toEqual(
        [],
      )
    })
  })

  test.describe("with src", () => {
    test("reset forgets a cafe search and cancels its replacement while the field has focus @LCUI-128-remote", async ({
      page,
    }) => {
      await visit(page, "components/combobox")
      const field = cafe(page)
      await wrapInForm(field)
      await field.fill("ko")
      await expect(options(page, "Cafe").first()).toContainText("Kohi Kobo")
      await field.press("ArrowDown")
      await field.press("Enter")
      await expect(field).toHaveValue("Kohi Kobo")
      await field.evaluate(({ form }) => form.reset())
      await expect(field).toHaveValue("")
      await expect(page.locator("input[type=hidden][name='visit[cafe_id]']")).toHaveValue("")
      await field.press("ArrowDown")
      await expect(field).toHaveAttribute("aria-expanded", "false")
      await expect(page.locator("#cafe-results")).toBeEmpty()

      // Let a response through even after cancellation, as if it had already arrived.
      await page.evaluate(() => {
        window.fetch = (_url, { signal }) =>
          new Promise((resolve) => {
            window.signal = signal
            window.answer = (html) => resolve(new Response(html))
          })
      })
      await field.fill("glitch")
      await page.waitForFunction(() => window.answer)
      await field.evaluate(({ form }) => form.reset())
      expect(await page.evaluate(() => window.signal.aborted)).toBe(true)
      await page.evaluate((html) => window.answer(html), frame(CAFES))
      await expect(page.locator("#cafe-listbox")).not.toHaveAttribute("aria-busy")
      await expect(page.locator("#cafe-results")).toBeEmpty()
      await expect(field).toHaveAttribute("aria-expanded", "false")
    })

    test("Typing loads the options from the server into the list", async ({ page }) => {
      await visit(page, "components/combobox")
      await cafe(page).pressSequentially("ko")
      await expect(options(page, "Cafe").first()).toBeVisible()
      await expect(listbox(page, "Cafe")).not.toHaveAttribute("aria-busy")
      await cafe(page).press("ArrowDown")
      await cafe(page).press("Enter")
      await expect(cafe(page)).toHaveValue("Kohi Kobo")
      await expect(page.locator("input[type=hidden][name='visit[cafe_id]']")).toHaveValue(
        "kohi-kobo",
      )
    })

    test("an edited cafe cannot commit the last query while its replacement loads", async ({
      page,
    }) => {
      let release
      const held = new Promise((resolve) => {
        release = resolve
      })
      await page.route("**/combobox/cafes.html?*", async (route) => {
        const first = new URL(route.request().url()).searchParams.get("q") === "ko"
        if (!first) await held
        await route.fulfill({ contentType: "text/html", body: frame([CAFES[first ? 0 : 2]]) })
      })
      await visit(page, "components/combobox")
      const field = cafe(page)
      const value = page.locator("input[type=hidden][name='visit[cafe_id]']")
      await field.fill("ko")
      await expect(options(page, "Cafe")).toHaveText([/Kohi Kobo/])
      await field.fill("glitch")
      expect(await page.locator("#cafe-results [role=option]").count()).toBe(0)
      await expect(page.locator("#cafe-listbox")).toHaveAttribute("aria-busy", "true")
      await field.press("ArrowDown")
      await field.press("Enter")
      expect(await value.inputValue()).toBe("")
      release()
      await expect(options(page, "Cafe")).toHaveText([/Glitch Coffee/])
      await field.press("ArrowDown")
      await field.press("Enter")
      await expect(value).toHaveValue("Glitch Coffee")
      await expect(field).toHaveAttribute("aria-expanded", "false")
    })

    test("returning focus after Tab cannot revive a dismissed cafe request", async ({ page }) => {
      let release
      const held = new Promise((resolve) => {
        release = resolve
      })
      await page.route("**/combobox/cafes.html?*", async (route) => {
        await held
        await route.fulfill({ contentType: "text/html", body: frame(CAFES) }).catch(() => {})
      })
      await visit(page, "components/combobox")
      const field = cafe(page)
      const request = page.waitForRequest("**/combobox/cafes.html?*")
      await field.fill("ko")
      await request
      await field.press("Tab")
      await field.focus()
      release()
      await expect(page.locator("#cafe-listbox")).not.toHaveAttribute("aria-busy")
      await expect(field).toHaveValue("")
      await expect(field).toHaveAttribute("aria-expanded", "false")
    })

    test("The list keeps its side of the field as the results change", async ({ page }) => {
      // Few results fit below a field low on the screen where many don't: the side is chosen for the
      // tallest list, so the list never jumps from above the field to below it as results come.
      await page.route("**/combobox/cafes.html?*", (route) => {
        const query = new URL(route.request().url()).searchParams.get("q")
        return route.fulfill({
          contentType: "text/html",
          body: frame(query === "ko" ? CAFES : CAFES.slice(0, 1)),
        })
      })
      await visit(page, "components/combobox")
      const field = cafe(page)
      await field.evaluate((element) => {
        const { bottom } = element.getBoundingClientRect()
        scrollBy(0, bottom - (innerHeight - 170))
      })
      const panel = page.locator("#cafe-panel")
      await field.pressSequentially("ko")
      await expect(options(page, "Cafe").first()).toContainText("Kohi Kobo")
      const placed = await panel.getAttribute("data-placed")
      await field.fill("")
      await field.pressSequentially("f")
      await expect(options(page, "Cafe")).toHaveCount(1)
      await expect(panel).toHaveAttribute("data-placed", placed)
    })

    test("A newer query replaces the one in flight, busy while it loads", async ({ page }) => {
      let releaseFirst
      const held = new Promise((resolve) => {
        releaseFirst = resolve
      })
      const queries = []
      await page.route("**/combobox/cafes.html?*", async (route) => {
        const query = new URL(route.request().url()).searchParams.get("q")
        queries.push(query)
        if (query === "k") await held
        const matches = CAFES.filter(([name]) => name.toLowerCase().includes(query.toLowerCase()))
        await route.fulfill({ contentType: "text/html", body: frame(matches) }).catch(() => {})
      })
      await visit(page, "components/combobox")
      await cafe(page).fill("k")
      await expect.poll(() => queries).toEqual(["k"])
      await expect(page.locator("#cafe-listbox")).toHaveAttribute("aria-busy", "true")
      await expect(
        page.locator("main .lc-combobox[data-busy] [data-slot=combobox-spinner]"),
      ).toBeVisible()

      await cafe(page).fill("glitch")
      await expect(options(page, "Cafe")).toHaveText([/Glitch Coffee/])
      releaseFirst()
      await expect(listbox(page, "Cafe")).not.toHaveAttribute("aria-busy")
      await expect(options(page, "Cafe")).toHaveText([/Glitch Coffee/])
      await expect(page.locator("main [data-slot=combobox-status]").nth(1)).toHaveText("1 option")
    })

    test("No results and a failed load each say so", async ({ page }) => {
      await page.route("**/combobox/cafes.html?*", (route) => {
        const query = new URL(route.request().url()).searchParams.get("q")
        if (query === "boom") return route.fulfill({ status: 500, body: "Server error" })
        if (query === "gone") return route.abort("internetdisconnected")
        return route.fulfill({ contentType: "text/html", body: frame([]) })
      })
      await visit(page, "components/combobox")
      await reportRequests(page)
      const note = page.locator("#cafe-panel [data-slot=combobox-empty]")
      await cafe(page).fill("zzz")
      await expect(note).toHaveText("No matches")
      await expect(cafe(page)).toHaveAttribute("aria-expanded", "true")
      await cafe(page).fill("boom")
      await expect(note).toHaveText("Couldn't load options. Try again.")
      await expect(options(page, "Cafe")).toHaveCount(0)
      expect(page.url()).toContain("/components/combobox")
      await cafe(page).fill("gone")
      await expect(note).toHaveText("Couldn't load options. Try again.")
      // The popup says so, and the layout's request toast stays away.
      await expect.poll(() => requestFailures(page)).toHaveLength(2)
      await expect(requestToasts(page)).toHaveCount(0)
    })

    test("Clearing the text cancels the request and closes the list", async ({ page }) => {
      await visit(page, "components/combobox")
      await cafe(page).fill("ko")
      await expect(cafe(page)).toHaveAttribute("aria-expanded", "true")
      await cafe(page).fill("")
      await expect(cafe(page)).toHaveAttribute("aria-expanded", "false")
      await expect(page.locator("#cafe-listbox")).not.toHaveAttribute("aria-busy")
    })
  })

  test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false })

    test("choices are a native select, and src: a text field that sends its text", async ({
      page,
    }) => {
      await page.goto("/components/combobox.html")
      const select = page.locator("select[name='expense[payer_id]']")
      await expect(select).toBeVisible()
      await expect(select).toBeEnabled()
      await expect(select).toHaveValue("2")
      await expect(payer(page)).toBeHidden()
      await expect(page.locator("input[type=text][name='visit[cafe_id]']")).toBeVisible()
    })
  })
})
