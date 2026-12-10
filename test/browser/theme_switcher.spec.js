import { expect, ready, test, visit } from "./support.js"

// The docs layout applies the theme with lc_theme_script(storage_key: "lostcoords-ui:theme") and
// colours the browser's bars with a theme-color pair for light and dark; the theme page shows two
// segmented lc_theme_switchers, one with labels, one with icons, and one in a menu.
const KEY = "lostcoords-ui:theme"
const PAGE = "components/theme"

const html = (page) => page.locator("html")
const switchers = (page) =>
  page.locator("main [data-example-preview] [data-slot=toggle-group][data-lc-theme-switcher]")
const choose = (page, label, nth = 0) =>
  switchers(page).nth(nth).locator("label").filter({ hasText: label })
const checked = (page) =>
  switchers(page).evaluateAll((groups) =>
    groups.map((group) => group.querySelector("input:checked")?.value ?? null),
  )
const stored = (page) => page.evaluate((key) => localStorage.getItem(key), KEY)

// Before any script of the page, and before <html> exists: what <html> carries at the first
// frame, and every write of data-theme from then on.
async function watchRoot(page) {
  await page.addInitScript(() => {
    window.themeWrites = []
    new MutationObserver((records) => {
      for (const record of records)
        if (record.target === document.documentElement)
          window.themeWrites.push(record.target.getAttribute(record.attributeName))
    }).observe(document, { attributes: true, attributeFilter: ["data-theme"], subtree: true })
    requestAnimationFrame(() => {
      const root = document.documentElement
      window.firstFrame = {
        theme: root.getAttribute("data-theme"),
        choice: root.getAttribute("data-lc-theme-choice"),
        background: document.body && getComputedStyle(document.body).backgroundColor,
      }
    })
  })
}

const store = (page, choice) =>
  page.addInitScript(([key, choice]) => localStorage.setItem(key, choice), [KEY, choice])

test.describe("before the first paint", () => {
  test("A stored dark theme is on the page at its first frame", async ({ page }) => {
    await watchRoot(page)
    await store(page, "dark")
    await visit(page, PAGE)
    const first = await page.evaluate(() => window.firstFrame)
    expect(first.theme).toBe("dark")
    expect(first.choice).toBe("dark")
    const dark = await page.evaluate(() => getComputedStyle(document.body).backgroundColor)
    if (first.background) expect(first.background).toBe(dark)
  })

  test("With nothing stored, the device's dark appearance is on the page at its first frame", async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: "dark" })
    await watchRoot(page)
    await visit(page, PAGE)
    expect(await page.evaluate(() => window.firstFrame)).toMatchObject({
      theme: "dark",
      choice: "system",
    })
  })

  test("A stored light theme wins over a dark device", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" })
    await watchRoot(page)
    await store(page, "light")
    await visit(page, PAGE)
    expect(await page.evaluate(() => window.firstFrame.theme)).toBe("light")
  })

  test("data-theme is written once on load, and the switchers show the stored choice", async ({
    page,
  }) => {
    await watchRoot(page)
    await store(page, "dark")
    await visit(page, PAGE)
    expect(await page.evaluate(() => window.themeWrites)).toEqual(["dark"])
    await expect.poll(() => checked(page)).toEqual(["dark", "dark"])
  })
})

test.describe("a switcher", () => {
  test("Choosing dark applies, stores and announces it, and every switcher follows", async ({
    page,
  }) => {
    await visit(page, PAGE)
    await page.evaluate(() => {
      window.themeChanges = []
      document.addEventListener("lc-theme:change", (event) =>
        window.themeChanges.push({
          ...event.detail,
          fromSwitcher: event.target.matches?.("[data-lc-theme-switcher]") ?? false,
        }),
      )
    })
    await choose(page, "Dark").click()
    await expect(html(page)).toHaveAttribute("data-theme", "dark")
    await expect(html(page)).toHaveAttribute("data-lc-theme-choice", "dark")
    expect(await stored(page)).toBe("dark")
    expect(await checked(page)).toEqual(["dark", "dark"])
    expect(await page.evaluate(() => window.themeChanges)).toEqual([
      { choice: "dark", theme: "dark", fromSwitcher: true },
    ])
    // The docs header's own button follows the kit's theme.
    await expect(page.getByRole("button", { name: "Switch to light theme" })).toHaveAttribute(
      "aria-pressed",
      "true",
    )
  })

  test("No transition runs while the page changes theme", async ({ page }) => {
    await visit(page, PAGE)
    await page.evaluate(() => {
      const probe = document.createElement("div")
      probe.id = "theme-probe"
      probe.style.cssText =
        "background-color: var(--background); color: var(--foreground); transition: background-color 10s, color 10s"
      document.querySelector("main").append(probe)
    })
    const light = await page
      .locator("#theme-probe")
      .evaluate((probe) => getComputedStyle(probe).backgroundColor)
    await choose(page, "Dark").click()
    await expect(html(page)).toHaveAttribute("data-theme", "dark")
    // The stylesheet that holds transitions off leaves two frames after the switch.
    await expect.poll(() => page.evaluate(() => document.adoptedStyleSheets.length)).toBe(0)
    const after = await page.evaluate(() => ({
      background: getComputedStyle(document.getElementById("theme-probe")).backgroundColor,
      transitions: document
        .getAnimations()
        .filter((animation) => animation instanceof CSSTransition)
        .map((animation) => `${animation.transitionProperty} on ${animation.effect.target.id}`),
    }))
    expect(after.background).not.toBe(light)
    expect(after.transitions.filter((name) => name.endsWith("theme-probe"))).toEqual([])
  })

  test("Arrow keys move through the choices and apply each", async ({ page }) => {
    await store(page, "light")
    await visit(page, PAGE)
    await switchers(page).first().locator("input:checked").focus()
    await page.keyboard.press("ArrowRight")
    await expect(html(page)).toHaveAttribute("data-lc-theme-choice", "dark")
    await expect(html(page)).toHaveAttribute("data-theme", "dark")
    await page.keyboard.press("ArrowLeft")
    await expect(html(page)).toHaveAttribute("data-lc-theme-choice", "light")
    await expect(html(page)).toHaveAttribute("data-theme", "light")
  })

  test("Choosing system forgets the stored choice and shows the device's appearance", async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: "dark" })
    await store(page, "light")
    await visit(page, PAGE)
    await expect(html(page)).toHaveAttribute("data-theme", "light")
    await choose(page, "System", 1).click()
    await expect(html(page)).toHaveAttribute("data-theme", "dark")
    await expect(html(page)).toHaveAttribute("data-lc-theme-choice", "system")
    expect(await page.evaluate((key) => localStorage.getItem(key), KEY)).toBeNull()
  })

  test("Each icon is named for assistive technology", async ({ page }) => {
    await visit(page, PAGE)
    const icons = switchers(page).nth(1)
    for (const name of ["System", "Light", "Dark"])
      await expect(icons.getByRole("radio", { name, exact: true })).toHaveCount(1)
  })
})

test.describe("in a menu", () => {
  const trigger = (page) =>
    page.locator("main [data-example-preview] [data-lc-theme-switcher]").getByRole("button", {
      name: "Theme",
    })
  const shownIcon = (page) =>
    trigger(page).evaluate((button) =>
      [...button.querySelectorAll("[data-lc-theme-icon]")]
        .filter((icon) => icon.checkVisibility())
        .map((icon) => icon.dataset.lcThemeIcon),
    )

  test("Its button shows the choice's icon and opens the choices, checked", async ({ page }) => {
    await store(page, "dark")
    await visit(page, PAGE)
    expect(await shownIcon(page)).toEqual(["dark"])

    await trigger(page).click()
    const menu = page.getByRole("menu", { name: "Theme" })
    await expect(menu.getByRole("menuitemradio")).toHaveText(["System", "Light", "Dark"])
    await expect(menu.getByRole("menuitemradio", { name: "Dark" })).toHaveAttribute(
      "aria-checked",
      "true",
    )
    await expect(menu.getByRole("menuitemradio", { name: "Light" })).toHaveAttribute(
      "aria-checked",
      "false",
    )
  })

  test("Choosing in it applies and stores the theme, and the other switchers follow", async ({
    page,
  }) => {
    await visit(page, PAGE)
    expect(await shownIcon(page)).toEqual(["system"])
    await page.evaluate(() => {
      window.themeChanges = []
      document.addEventListener("lc-theme:change", (event) =>
        window.themeChanges.push(event.target.matches?.("[data-lc-theme-switcher]") ?? false),
      )
    })
    await trigger(page).focus()
    await page.keyboard.press("Enter")
    const menu = page.getByRole("menu", { name: "Theme" })
    await menu.getByRole("menuitemradio", { name: "Dark" }).click()

    await expect(html(page)).toHaveAttribute("data-theme", "dark")
    await expect(html(page)).toHaveAttribute("data-lc-theme-choice", "dark")
    expect(await stored(page)).toBe("dark")
    expect(await checked(page)).toEqual(["dark", "dark"])
    expect(await shownIcon(page)).toEqual(["dark"])
    expect(await page.evaluate(() => window.themeChanges)).toEqual([true])

    // A segmented switcher's pick checks the menu's radio too, while the menu is closed.
    await choose(page, "Light").click()
    const radio = (value) =>
      page.locator(`main [data-lc-theme-switcher] [role=menuitemradio][value=${value}]`)
    await expect(radio("light")).toHaveAttribute("aria-checked", "true")
    await expect(radio("dark")).toHaveAttribute("aria-checked", "false")
    expect(await shownIcon(page)).toEqual(["light"])
  })
})

test.describe("theme-color", () => {
  const media = (page) =>
    page.evaluate(() =>
      [...document.querySelectorAll('meta[name="theme-color"]')].map((meta) => [
        meta.content,
        meta.media,
      ]),
    )
  const LIGHT = "(prefers-color-scheme: light)"
  const DARK = "(prefers-color-scheme: dark)"

  test("The browser's bars take the chosen theme's colour, and the device's for system", async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: "light" })
    await visit(page, PAGE)
    expect(await media(page)).toEqual([
      ["#ffffff", LIGHT],
      ["#151515", DARK],
    ])

    await choose(page, "Dark").click()
    await expect
      .poll(() => media(page))
      .toEqual([
        ["#ffffff", "not all"],
        ["#151515", "all"],
      ])
    await choose(page, "Light").click()
    await expect
      .poll(() => media(page))
      .toEqual([
        ["#ffffff", "all"],
        ["#151515", "not all"],
      ])
    await choose(page, "System").click()
    await expect
      .poll(() => media(page))
      .toEqual([
        ["#ffffff", LIGHT],
        ["#151515", DARK],
      ])
  })

  test("A stored choice holds through a Turbo visit, which renders the server's pair", async ({
    page,
  }) => {
    await store(page, "dark")
    await visit(page, PAGE)
    await expect
      .poll(() => media(page))
      .toEqual([
        ["#ffffff", "not all"],
        ["#151515", "all"],
      ])
    await page.locator('aside a[href="/components/toggle_group"]').first().click()
    await page.waitForFunction(() => document.title.startsWith("Toggle group"))
    await ready(page)
    await expect
      .poll(() => media(page))
      .toEqual([
        ["#ffffff", "not all"],
        ["#151515", "all"],
      ])
  })
})

test.describe("system", () => {
  test("While system is chosen, the page follows the device's appearance", async ({ page }) => {
    await visit(page, PAGE)
    await expect(html(page)).toHaveAttribute("data-lc-theme-choice", "system")
    await page.emulateMedia({ colorScheme: "dark" })
    await expect(html(page)).toHaveAttribute("data-theme", "dark")
    await page.emulateMedia({ colorScheme: "light" })
    await expect(html(page)).toHaveAttribute("data-theme", "light")
  })

  test("A chosen theme stays when the device's appearance changes", async ({ page }) => {
    await store(page, "light")
    await visit(page, PAGE)
    await page.emulateMedia({ colorScheme: "dark" })
    await page.evaluate(() => new Promise(requestAnimationFrame))
    await expect(html(page)).toHaveAttribute("data-theme", "light")
  })

  test("A choice made in another tab applies here", async ({ page, context }) => {
    await visit(page, PAGE)
    const other = await context.newPage()
    await visit(other, PAGE)
    await choose(other, "Dark").click()
    await expect(html(page)).toHaveAttribute("data-theme", "dark")
    await expect.poll(() => checked(page)).toEqual(["dark", "dark"])
  })
})

test.describe("Turbo", () => {
  test("The theme and the switchers' choice stay through visits, without writing data-theme again", async ({
    page,
  }) => {
    await watchRoot(page)
    await visit(page, PAGE)
    await choose(page, "Dark").click()
    await expect(html(page)).toHaveAttribute("data-theme", "dark")
    await page.evaluate(() => {
      window.turboVisitMarker = true
    })
    await page.locator('aside a[href="/components/toggle_group"]').first().click()
    await page.waitForFunction(() => document.title.startsWith("Toggle group"))
    await ready(page)
    await page.locator('aside a[href="/components/theme"]').first().click()
    await page.waitForFunction(() => document.title.startsWith("Theme switcher"))
    await ready(page)
    expect(await page.evaluate(() => window.turboVisitMarker)).toBe(true)
    await expect(html(page)).toHaveAttribute("data-theme", "dark")
    expect(await checked(page)).toEqual(["dark", "dark"])
    expect(await page.evaluate(() => window.themeWrites)).toEqual(["light", "dark"])
  })

  test("A refresh that morphs the page keeps the switchers' choice", async ({ page }) => {
    await visit(page, PAGE)
    await choose(page, "Dark").click()
    await expect(html(page)).toHaveAttribute("data-theme", "dark")
    await page.evaluate(
      () =>
        new Promise((resolve) => {
          document.addEventListener("turbo:load", resolve, { once: true })
          window.Turbo.visit(location.href, { action: "replace" })
        }),
    )
    await ready(page)
    expect(await checked(page)).toEqual(["dark", "dark"])
    await expect(html(page)).toHaveAttribute("data-theme", "dark")
  })
})
