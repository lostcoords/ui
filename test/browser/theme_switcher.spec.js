import { example, expect, ready, reportRequests, settled, test, visit } from "./support.js"

// The docs layout applies the theme with lc_theme_script(storage_key: "lostcoords-ui:theme") and
// colours the browser's bars with a theme-color pair for light and dark; the theme page shows two
// segmented lc_theme_switchers, one with labels, one with icons, and one in a menu.
const KEY = "lostcoords-ui:theme"
const PAGE = "components/theme"

const html = (page) => page.locator("html")
const switchers = (page) =>
  example(page, "Light, dark and system").locator(
    "[data-example-preview] [data-slot=toggle-group][data-lc-theme-switcher]",
  )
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
    example(page, "In a menu, for a header")
      .locator("[data-example-preview] [data-lc-theme-switcher]")
      .getByRole("button", { name: "Theme" })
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
    // The press lands on an item only once the menu has opened and finished placing and scaling
    // itself: a click that arrives while it still moves is not one the item receives, and the
    // choice is never made (the 0.24.0 release run). Wait for that, not for a time.
    await expect(trigger(page)).toHaveAttribute("aria-expanded", "true")
    await expect(menu).toHaveAttribute("data-placed")
    await settled(page, "main [data-lc-theme-switcher] [role=menu]")
    const dark = menu.getByRole("menuitemradio", { name: "Dark" })
    await dark.click()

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
      [...document.head.querySelectorAll('meta[name="theme-color"]')].map((meta) => [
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

// A docs page's HTML as the server sends it, changed on the way: the head script given options
// (data-lc-theme-default, data-lc-theme-dark-reader), a page's own theme, a server-rendered theme.
const rewrite = (page, path, change) =>
  page.route(`**/${path}{,.html}`, async (route) => {
    const response = await route.fetch()
    await route.fulfill({ response, body: change(await response.text()) })
  })
const withScript = (attributes) => (html) =>
  html.replaceAll("<script data-lc-theme-key=", `<script ${attributes} data-lc-theme-key=`)
const withForcedTheme = (theme) => (html) =>
  html.replace("<head>", `<head><meta name="lc-theme" content="${theme}">`)
const visitAside = async (page, path, title) => {
  await page.locator(`aside a[href="/${path}"]`).first().click()
  await page.waitForFunction((title) => document.title.startsWith(title), title)
  await ready(page)
}

test.describe("a toggle", () => {
  const toggle = (page) =>
    page.locator("main [data-example-preview] button[data-lc-theme-switcher=toggle]").first()
  const shownIcon = (button) =>
    button.evaluate((node) =>
      [...node.querySelectorAll("[data-lc-theme-icon]")]
        .filter((icon) => icon.checkVisibility())
        .map((icon) => icon.dataset.lcThemeIcon),
    )

  test("One press flips light and dark, stores it, and every toggle follows", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" })
    await visit(page, PAGE)
    await expect(toggle(page)).toHaveAccessibleName("Dark theme")
    await expect(toggle(page)).toHaveAttribute("aria-pressed", "false")
    expect(await shownIcon(toggle(page))).toEqual(["moon"])
    await page.evaluate(() => {
      window.themeChanges = []
      document.addEventListener("lc-theme:change", (event) =>
        window.themeChanges.push([event.detail.theme, event.target.dataset?.lcThemeSwitcher]),
      )
    })

    await toggle(page).click()
    await expect(html(page)).toHaveAttribute("data-theme", "dark")
    await expect(html(page)).toHaveAttribute("data-lc-theme-choice", "dark")
    expect(await stored(page)).toBe("dark")
    for (const button of await page.locator("button[data-lc-theme-switcher=toggle]").all())
      await expect(button).toHaveAttribute("aria-pressed", "true")
    expect(await shownIcon(toggle(page))).toEqual(["sun"])
    expect(await checked(page)).toEqual(["dark", "dark"])

    await toggle(page).press("Enter")
    await expect(html(page)).toHaveAttribute("data-theme", "light")
    await expect(toggle(page)).toHaveAttribute("aria-pressed", "false")
    expect(await page.evaluate(() => window.themeChanges)).toEqual([
      ["dark", "toggle"],
      ["light", "toggle"],
    ])
  })

  test("From system, a press turns away from the device's appearance", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" })
    await visit(page, PAGE)
    await expect(toggle(page)).toHaveAttribute("aria-pressed", "true")
    await toggle(page).click()
    await expect(html(page)).toHaveAttribute("data-theme", "light")
    await expect(html(page)).toHaveAttribute("data-lc-theme-choice", "light")
  })

  test("A switch row in a menu chooses dark and light, checked while dark", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" })
    await visit(page, PAGE)
    await page.getByRole("button", { name: "Account" }).click()
    const row = page.getByRole("menu", { name: "Account" }).getByRole("menuitemcheckbox", {
      name: "Dark theme",
    })
    await expect(row).toHaveAttribute("aria-checked", "false")
    await row.click()
    await expect(html(page)).toHaveAttribute("data-theme", "dark")
    await expect(row).toHaveAttribute("aria-checked", "true")
    await expect(toggle(page)).toHaveAttribute("aria-pressed", "true")
    await row.click()
    await expect(html(page)).toHaveAttribute("data-theme", "light")
    await expect(row).toHaveAttribute("aria-checked", "false")
  })
})

test.describe("lc_theme_script options", () => {
  test("default: light keeps a reader who never chose light on a dark device", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" })
    await rewrite(page, PAGE, withScript('data-lc-theme-default="light"'))
    await watchRoot(page)
    await visit(page, PAGE)
    expect(await page.evaluate(() => window.firstFrame)).toMatchObject({
      theme: "light",
      choice: "light",
    })
    await expect.poll(() => checked(page)).toEqual(["light", "light"])

    // System is then a choice of its own, and stored; the default is no entry.
    await choose(page, "System").click()
    await expect(html(page)).toHaveAttribute("data-theme", "dark")
    expect(await stored(page)).toBe("system")
    await choose(page, "Light").click()
    expect(await stored(page)).toBeNull()
  })

  test("A page's own theme shows from its first frame and holds until a visit leaves it", async ({
    page,
  }) => {
    await store(page, "dark")
    await rewrite(page, "components/toggle_group", withForcedTheme("light"))
    await watchRoot(page)
    await visit(page, "components/toggle_group")
    expect(await page.evaluate(() => window.firstFrame)).toMatchObject({
      theme: "light",
      choice: "dark",
    })

    await visitAside(page, "components/theme", "Theme switcher")
    await expect(html(page)).toHaveAttribute("data-theme", "dark")
    await page.evaluate(() => {
      window.themeChanges = []
      document.addEventListener("lc-theme:change", (event) =>
        window.themeChanges.push(event.detail),
      )
    })
    await visitAside(page, "components/toggle_group", "Toggle group")
    await expect(html(page)).toHaveAttribute("data-theme", "light")
    await expect(html(page)).toHaveAttribute("data-lc-theme-choice", "dark")
    expect(await page.evaluate(() => window.themeChanges)).toEqual([
      { choice: "dark", theme: "light" },
    ])
    await page.goBack()
    await page.waitForFunction(() => document.title.startsWith("Theme switcher"))
    await expect(html(page)).toHaveAttribute("data-theme", "dark")
  })

  test("dark_reader: Dark Reader's dark mode turns the dark theme on, and off with it", async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: "light" })
    await store(page, "light")
    await rewrite(page, PAGE, withScript("data-lc-theme-dark-reader"))
    await visit(page, PAGE)
    await expect(html(page)).toHaveAttribute("data-theme", "light")
    await page.evaluate(() =>
      document.documentElement.setAttribute("data-darkreader-scheme", "dark"),
    )
    await expect(html(page)).toHaveAttribute("data-theme", "dark")
    await expect(html(page)).toHaveAttribute("data-lc-theme-choice", "light")
    await page.evaluate(() => document.documentElement.removeAttribute("data-darkreader-scheme"))
    await expect(html(page)).toHaveAttribute("data-theme", "light")
  })

  test("Without dark_reader:, Dark Reader's attribute changes nothing", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" })
    await visit(page, PAGE)
    await page.evaluate(() =>
      document.documentElement.setAttribute("data-darkreader-scheme", "dark"),
    )
    await page.evaluate(() => new Promise(requestAnimationFrame))
    await expect(html(page)).toHaveAttribute("data-theme", "light")
  })
})

// shirabe's edge-cached pages: the server renders data-theme="system" and no script resolves it.
test.describe("a server-rendered system theme", () => {
  const serverSystem = (html) =>
    html
      .replace("<html", '<html data-theme="system" data-lc-theme-choice="system"')
      .replaceAll(/<script[^>]*data-lc-theme-key[^>]*>[\s\S]*?<\/script>/g, "")
  const background = (page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor)

  test("The stylesheet follows the device, and a choice keeps system for system", async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: "light" })
    const light = await (async () => {
      await visit(page, PAGE)
      return background(page)
    })()
    await page.emulateMedia({ colorScheme: "dark" })
    await visit(page, PAGE)
    const dark = await background(page)
    expect(dark).not.toBe(light)

    await rewrite(page, PAGE, serverSystem)
    await watchRoot(page)
    await visit(page, PAGE)
    expect(await page.evaluate(() => window.firstFrame)).toMatchObject({
      theme: "system",
      choice: "system",
    })
    expect(await background(page)).toBe(dark)
    await expect(html(page)).toHaveAttribute("data-theme", "system")
    await expect.poll(() => checked(page)).toEqual(["system", "system"])
    await expect(
      page.locator("main [data-example-preview] button[data-lc-theme-switcher=toggle]").first(),
    ).toHaveAttribute("aria-pressed", "true")

    await page.evaluate(() => {
      window.themeChanges = []
      document.addEventListener("lc-theme:change", (event) =>
        window.themeChanges.push(event.detail),
      )
    })
    await page.emulateMedia({ colorScheme: "light" })
    await expect.poll(() => background(page)).toBe(light)
    await expect(html(page)).toHaveAttribute("data-theme", "system")
    await expect
      .poll(() => page.evaluate(() => window.themeChanges))
      .toEqual([{ choice: "system", theme: "light" }])

    await choose(page, "Dark").click()
    await expect(html(page)).toHaveAttribute("data-theme", "dark")
    await choose(page, "System").click()
    await expect(html(page)).toHaveAttribute("data-theme", "system")
  })
})

test.describe("one theme-color", () => {
  const withPageColor = (html) =>
    html.replace(
      "<head>",
      '<head><meta name="theme-color" content="#ffffff" data-lc-theme-color="">',
    )
  const pageColor = (page) =>
    page.evaluate(() => document.head.querySelector("meta[data-lc-theme-color]").content)
  const background = (page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor)

  test("It takes the page's background in each theme, at once after a visit", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" })
    await rewrite(page, "components/*", withPageColor)
    await store(page, "dark")
    await visit(page, PAGE)
    await expect.poll(() => pageColor(page)).toBe(await background(page))

    await page.evaluate(() => {
      window.pageColors = []
      new MutationObserver(() =>
        window.pageColors.push(document.head.querySelector("meta[data-lc-theme-color]")?.content),
      ).observe(document.head, { attributes: true, childList: true, subtree: true })
    })
    await visitAside(page, "components/toggle_group", "Toggle group")
    const dark = await background(page)
    expect(await pageColor(page)).toBe(dark)
    // The colour read on the first page is written as Turbo renders the next, over the server's.
    expect(await page.evaluate(() => window.pageColors.at(-1))).toBe(dark)

    await page.evaluate(() =>
      import("lostcoords/ui/helpers/theme").then(({ setTheme }) => setTheme("light")),
    )
    await expect.poll(() => pageColor(page)).toBe(await background(page))
    expect(await pageColor(page)).not.toBe(dark)
  })
})

test.describe("data-lc-theme-color-source", () => {
  const withPageColor = (html) =>
    html.replace(
      "<head>",
      '<head><meta name="theme-color" content="#ffffff" data-lc-theme-color="">',
    )
  const pageColor = (page) =>
    page.evaluate(() => document.head.querySelector("meta[data-lc-theme-color]").content)

  test("The bars follow the named element's background, not the body's, in each theme", async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: "light" })
    await rewrite(page, "components/theme", withPageColor)
    await visit(page, PAGE)
    await page.evaluate(() => {
      const hero = document.createElement("div")
      hero.setAttribute("data-lc-theme-color-source", "")
      hero.style.cssText = "background-color: var(--primary); block-size: 2rem"
      document.querySelector("main").prepend(hero)
    })
    const hero = () =>
      page.evaluate(
        () =>
          getComputedStyle(document.querySelector("[data-lc-theme-color-source]")).backgroundColor,
      )
    const body = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor)

    // The page asks again, as the next frame after a switch does.
    await choose(page, "Light").click()
    await expect.poll(async () => (await pageColor(page)) === (await hero())).toBe(true)
    expect(await hero()).not.toBe(await body())
    const light = await hero()

    await choose(page, "Dark").click()
    await expect(html(page)).toHaveAttribute("data-theme", "dark")
    await expect.poll(async () => (await pageColor(page)) === (await hero())).toBe(true)
    expect(await pageColor(page)).not.toBe(await body())
    expect(await hero()).not.toBe(light)
  })
})

test.describe("lc_theme_switcher persist_url", () => {
  const URL = "/lc-test/preferences/theme"

  test("The docs example saves a pick through its stand-in and prints what was sent", async ({
    page,
  }) => {
    await visit(page, PAGE)
    const saved = example(page, "Saved on your server")
    await expect(saved).toContainText("Nothing sent yet")
    await saved.locator("label").filter({ hasText: "Dark" }).click()
    await expect(html(page)).toHaveAttribute("data-theme", "dark")
    await expect(saved).toContainText("PATCH /examples/theme  theme=dark")
    await expect(page.locator("[data-lc-request-toast]")).toHaveCount(0)
  })

  test("A pick applies at once, then goes to the server as a PATCH of theme", async ({ page }) => {
    await visit(page, PAGE)
    const sent = []
    await page.route(`**${URL}`, async (route) => {
      const request = route.request()
      sent.push({
        method: request.method(),
        body: request.postData(),
        accept: request.headers().accept,
      })
      await route.fulfill({ status: 204 })
    })
    await page.evaluate((url) => {
      for (const group of document.querySelectorAll("main [data-lc-theme-switcher]"))
        group.setAttribute("data-lc-theme-persist-url", url)
    }, URL)

    await choose(page, "Dark").click()
    await expect(html(page)).toHaveAttribute("data-theme", "dark")
    await expect.poll(() => sent.length).toBe(1)
    expect(sent[0].method).toBe("PATCH")
    expect(sent[0].body).toContain('name="theme"')
    expect(sent[0].body).toContain("dark")
    expect(sent[0].accept).toContain("text/vnd.turbo-stream.html")

    await choose(page, "System").click()
    await expect.poll(() => sent.length).toBe(2)
    expect(sent[1].body).toContain("system")
  })

  test("A failed save shows the request toast, and Retry sends it again", async ({ page }) => {
    await visit(page, PAGE)
    await reportRequests(page)
    let answer = 503
    let calls = 0
    await page.route(`**${URL}`, (route) => {
      calls++
      return route.fulfill({ status: answer, body: "" })
    })
    await page.evaluate((url) => {
      for (const group of document.querySelectorAll("main [data-lc-theme-switcher]"))
        group.setAttribute("data-lc-theme-persist-url", url)
    }, URL)

    await choose(page, "Dark").click()
    await expect(page.locator('[data-lc-request-toast="server"]')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe("dark")
    answer = 204
    await page.locator('[data-lc-request-toast="server"] [data-lc-request-retry]').click()
    await expect.poll(() => calls).toBe(2)
  })
})

// wariwari's logo: the dark one is lazy and hidden in the light theme, so it loads only when the
// switch shows it, a round trip with the logo blank. The theme assets example's dark image is
// pointed at an address whose answer this test holds back, before anything loads it.
test.describe("theme assets", () => {
  const DARK = "/theme-asset-dark.svg"
  const SVG =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 32" width="120" height="32"><rect width="120" height="32"/></svg>'
  const assets = (page) => page.locator("main [data-example-preview]:has([data-lc-theme-asset])")
  // The image is answered once the returned function is called, and never without it.
  const holdImage = async (page) => {
    let release
    const released = new Promise((resolve) => {
      release = resolve
    })
    await page.route(`**${DARK}`, async (route) => {
      await released
      await route.fulfill({ contentType: "image/svg+xml", body: SVG }).catch(() => {})
    })
    return release
  }
  const prepare = async (page) => {
    await page.emulateMedia({ colorScheme: "light" })
    await visit(page, PAGE)
    await assets(page).evaluate((preview, src) => {
      const image = preview.querySelector('[data-lc-theme-asset="dark"]')
      image.src = src
      window.assetAtSwitch = null
      new MutationObserver(() => {
        if (document.documentElement.dataset.theme === "dark" && !window.assetAtSwitch)
          window.assetAtSwitch = { complete: image.complete, width: image.naturalWidth }
      }).observe(document.documentElement, { attributeFilter: ["data-theme"] })
    }, DARK)
    expect(
      await assets(page)
        .locator('[data-lc-theme-asset="dark"]')
        .evaluate((image) => image.complete),
    ).toBe(false)
  }
  // Pressed from script, so no pointer passes over the switcher first.
  const press = (page) =>
    assets(page)
      .locator("button[data-lc-theme-switcher=toggle]")
      .evaluate((button) => button.click())

  test("A switch waits for the dark logo to decode, so it never shows blank", async ({ page }) => {
    const release = await holdImage(page)
    await prepare(page)
    await press(page)
    await page.evaluate(() => new Promise(requestAnimationFrame))
    await expect(html(page)).toHaveAttribute("data-theme", "light")
    release()
    await expect(html(page)).toHaveAttribute("data-theme", "dark")
    expect(await page.evaluate(() => window.assetAtSwitch)).toEqual({ complete: true, width: 120 })
  })

  test("A logo that never comes holds the switch back a second at most", async ({ page }) => {
    await holdImage(page)
    await prepare(page)
    const started = Date.now()
    await press(page)
    await expect(html(page)).toHaveAttribute("data-theme", "dark", { timeout: 3000 })
    expect(Date.now() - started).toBeGreaterThanOrEqual(900)
    expect(await page.evaluate(() => window.assetAtSwitch.complete)).toBe(false)
  })

  test("A pointer over a switcher starts loading the other theme's images", async ({ page }) => {
    ;(await holdImage(page))()
    await prepare(page)
    const requested = page.waitForRequest(`**${DARK}`)
    await assets(page).locator("button[data-lc-theme-switcher=toggle]").hover()
    await requested
  })
})
