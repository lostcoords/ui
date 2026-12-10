import { componentPages, expect, ready, test, visit } from "./support.js"

// A Turbo morph matches elements by id. When rows are reordered, it moves a row's id-carrying
// children (a menu's trigger and panel) into the row that takes its place and removes the emptied
// host. Stimulus disconnects that host only afterwards, when its targets are already gone.
test.describe("Turbo morphs", () => {
  // Every console error and uncaught exception from here on. Call before the first visit.
  const watchErrors = (page) => {
    const errors = []
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text())
    })
    page.on("pageerror", (error) => errors.push(error.message))
    return errors
  }
  // The errors seen once the page has answered again, so nothing reported earlier is still in flight.
  const seen = async (page, errors) => {
    await page.evaluate(() => document.readyState)
    return errors.map((error) => error.slice(0, 400))
  }
  const titled = (page, start) =>
    page.waitForFunction((start) => document.title.startsWith(start), start)

  test.describe("rows that each hold a menu", () => {
    const menuIds = (page) =>
      page
        .locator("#morph-rows [role=menu]")
        .evaluateAll((menus) => menus.map((menu) => menu.id).join())
    const rowMenu = (page) => page.locator("#row-a-menu")
    // Three rows, each with a copy of the page's first menu, morphed into a new order.
    const reordered = async (page) => {
      const errors = watchErrors(page)
      await visit(page, "components/menu")
      await page.evaluate(() => {
        const sample = document.querySelector('[data-controller~="lc-menu"]')
        const id = sample.querySelector('[data-lc-menu-target~="popover"]').id
        const row = (name) =>
          `<li><span>${name}</span>${sample.outerHTML.replaceAll(id, `row-${name}-menu`)}</li>`
        const list = document.createElement("ul")
        list.id = "morph-rows"
        list.innerHTML = ["a", "b", "c"].map(row).join("")
        document.querySelector("main").append(list)
        window.reorderRows = () => {
          const next = document.createElement("ul")
          next.id = "morph-rows"
          next.innerHTML = ["b", "a", "c"].map(row).join("")
          window.Turbo.morphElements(list, next)
        }
      })
      await ready(page)
      await page.evaluate(() => window.reorderRows())
      await ready(page)
      return errors
    }
    const openMoved = async (page) => {
      await page.locator("#row-a-menu-trigger").focus()
      await page.keyboard.press("ArrowDown")
      await expect
        .poll(() =>
          rowMenu(page).evaluate(
            (menu) => menu.matches(":popover-open") && menu.contains(document.activeElement),
          ),
        )
        .toBe(true)
    }
    const leave = async (page) => {
      await page.evaluate(() => {
        window.turboVisitMarker = true
      })
      await page
        .locator('aside a[href="/components/button"]')
        .first()
        .evaluate((link) => link.click())
      await titled(page, "Button")
      await ready(page)
    }

    test("A morph reorders rows that each hold a menu", async ({ page }) => {
      await reordered(page)
      expect(await menuIds(page)).toBe("row-b-menu,row-a-menu,row-c-menu")
    })

    test("Reordered menus disconnect without an error", async ({ page }) => {
      const errors = await reordered(page)
      expect(await menuIds(page)).toBe("row-b-menu,row-a-menu,row-c-menu")
      expect(await seen(page, errors)).toEqual([])
    })

    test("Arrow Down still opens a menu whose trigger a morph moved", async ({ page }) => {
      await reordered(page)
      await openMoved(page)
    })

    test("Arrow keys move through its items", async ({ page }) => {
      await reordered(page)
      await openMoved(page)
      await page.keyboard.press("ArrowDown")
      await expect
        .poll(() =>
          rowMenu(page).evaluate((menu) =>
            [...menu.querySelectorAll("[role^=menuitem]")].indexOf(document.activeElement),
          ),
        )
        .toBe(1)
    })

    test("The moved menu opens and closes without an error", async ({ page }) => {
      const errors = await reordered(page)
      await openMoved(page)
      await page.keyboard.press("Escape")
      await expect(rowMenu(page)).toBeHidden()
      expect(await seen(page, errors)).toEqual([])
    })

    test("The next visit goes through Turbo", async ({ page }) => {
      await reordered(page)
      await leave(page)
      expect(await page.evaluate(() => window.turboVisitMarker === true)).toBe(true)
    })

    test("Leaving the page after the morph closes no stale panel", async ({ page }) => {
      const errors = await reordered(page)
      await openMoved(page)
      await page.keyboard.press("Escape")
      await expect(rowMenu(page)).toBeHidden()
      await leave(page)
      expect(await seen(page, errors)).toEqual([])
    })
  })

  // A panel hears the page leave only while it is open, and closes before Turbo caches the page.
  test.describe("an open menu and a visit", () => {
    const trigger = (page) => page.locator('main [data-lc-menu-target~="trigger"]').first()
    const openThenVisitAndReturn = async (page) => {
      const errors = watchErrors(page)
      await visit(page, "components/menu")
      await trigger(page).click()
      await expect(trigger(page)).toHaveAttribute("aria-expanded", "true")
      // A click on a link would close the menu as an outside click before the visit starts.
      await page.evaluate(() => window.Turbo.visit("/components/button"))
      await titled(page, "Button")
      await page.goBack()
      // Turbo sets the title before it renders the restored body.
      await page.waitForFunction(
        () =>
          document.title.startsWith("Menu") &&
          Boolean(document.querySelector('main [data-lc-menu-target~="trigger"]')),
      )
      return errors
    }

    test("A menu opens", async ({ page }) => {
      await visit(page, "components/menu")
      await trigger(page).click()
      await expect(trigger(page)).toHaveAttribute("aria-expanded", "true")
    })

    test("Back restores the page with the menu closed", async ({ page }) => {
      await openThenVisitAndReturn(page)
      const open = await page.evaluate(() => ({
        panels: document.querySelectorAll("main [data-open], main :popover-open").length,
        triggers: document.querySelectorAll(
          'main [data-lc-menu-target~="trigger"][aria-expanded="true"]',
        ).length,
      }))
      expect(open).toEqual({ panels: 0, triggers: 0 })
    })

    test("An open menu closes for a visit without an error", async ({ page }) => {
      const errors = await openThenVisitAndReturn(page)
      await ready(page)
      expect(await seen(page, errors)).toEqual([])
    })
  })

  // A nav's indicator is tied to its current link in CSS, so the server's HTML places it too; the
  // server's HTML lacks only the mark of the link first rendered as current.
  test("A morph against server HTML keeps a nav's indicator where it is and its first link marked", async ({
    page,
  }) => {
    await visit(page, "components/nav_list")
    const nav = page.locator('main [data-example-preview] [data-controller~="lc-nav"]').first()
    const placed = () =>
      nav.evaluate((element) => {
        const box = element.querySelector("[data-slot=nav-indicator]").getBoundingClientRect()
        return {
          at: [box.left, box.top, box.width, box.height].map(Math.round),
          initial: element.querySelectorAll("[data-lc-nav-initial]").length,
        }
      })
    const before = await placed()
    expect(before.initial).toBe(1)
    await nav.evaluate((element) => {
      const server = element.cloneNode(true)
      for (const link of server.querySelectorAll("[data-lc-nav-initial]"))
        link.removeAttribute("data-lc-nav-initial")
      window.Turbo.morphElements(element, server)
    })
    await ready(page)
    expect(await placed()).toEqual(before)
  })

  // The same teardown for every controller the docs show: a host emptied before it is removed.
  test.describe("hosts emptied before they are removed", () => {
    const pages = [
      "foundations",
      "alert",
      "app_header",
      "avatar",
      "badge",
      "breadcrumb",
      "button",
      "card",
      "checkbox",
      "collapsible",
      "copy_button",
      "description_list",
      "dialog",
      "dock",
      "docs_shell",
      "emoji",
      "empty_state",
      "field",
      "glass",
      "icon_badge",
      "input",
      "link",
      "list_group",
      "menu",
      "select",
      "nav_list",
      "pager",
      "popover",
      "radio",
      "reveal",
      "search",
      "skeleton",
      "skip_link",
      "spinner",
      "switch",
      "table",
      "toc",
      "tabs",
      "textarea",
      "toast",
      "toggle",
      "toggle_group",
      "tooltip",
    ].map((name) => `/components/${name}`)
    // Pages of components 0.18.0 deletes, which an older export still lists.
    const deleted = ["char_counter", "hovercard", "kbd", "sidebar", "stats", "tab_bar", "time"].map(
      (name) => `/components/${name}`,
    )
    const hosts = 'main [data-controller*="lc-"]'

    for (const path of pages) {
      test(`${path}: emptied hosts disconnect cleanly`, async ({ page }) => {
        const errors = watchErrors(page)
        await visit(page, path)
        await page.locator(hosts).evaluateAll((found) => {
          for (const host of found) {
            host.replaceChildren()
            host.remove()
          }
        })
        // Stimulus has disconnected the removed hosts by the time the page answers again.
        await page.evaluate(() => document.dispatchEvent(new CustomEvent("turbo:before-cache")))
        expect(await seen(page, errors)).toEqual([])
      })
    }

    // The old sentence carried its numbers: "695 emptied hosts on 50 pages disconnected".
    test("emptied hosts on the component pages disconnected", async ({ page, request }) => {
      const listed = (await componentPages(request))
        .map((path) => `/${path}`)
        .filter((path) => !deleted.includes(path))
      expect([...pages].sort(), "the pages walked above are the export's component pages").toEqual(
        listed,
      )
      await visit(page, "components/menu")
      const count = await page.evaluate(
        async ([pages, hosts]) => {
          const counts = await Promise.all(
            pages.map(async (path) => {
              const response = await fetch(path)
              const html = new DOMParser().parseFromString(await response.text(), "text/html")
              return html.querySelectorAll(hosts).length
            }),
          )
          return counts.reduce((sum, n) => sum + n, 0)
        },
        [pages, hosts],
      )
      expect(count, `${count} emptied hosts on ${pages.length} pages`).toBeGreaterThan(50)
    })
  })
})

test.describe("Turbo navigation in the docs shell", () => {
  const sidebar = 'aside[aria-label="Documentation sidebar"]'
  const scrollTop = (page) => page.locator(sidebar).evaluate((aside) => aside.scrollTop)
  const currentHref = (page) =>
    page.locator(`${sidebar} [aria-current="page"]`).evaluate((link) => link.getAttribute("href"))
  const titled = (page, start) =>
    page.waitForFunction((start) => document.title.startsWith(start), start)
  const mark = (page) =>
    page.evaluate(() => {
      window.turboVisitMarker = true
    })
  const marked = (page) => page.evaluate(() => window.turboVisitMarker === true)
  // Scrolls the sidebar, then follows its Button link. Returns where the sidebar was.
  const visitButton = async (page) => {
    await page.locator(sidebar).evaluate((aside) => {
      aside.scrollTop = 400
    })
    const before = await scrollTop(page)
    await mark(page)
    // A locator click would first scroll the link into view, so the link clicks itself.
    await page.locator(`${sidebar} a[href="/components/button"]`).evaluate((link) => link.click())
    await page.waitForURL("**/components/button")
    await titled(page, "Button")
    return before
  }
  const reloadThenBack = async (page) => {
    const before = await visitButton(page)
    await page.reload()
    await titled(page, "Button")
    await page.goBack()
    // Turbo updates the URL before it renders the restored page.
    await titled(page, "Tooltip")
    return before
  }
  const visitInstallation = async (page) => {
    await mark(page)
    await page.locator('header a[href="/installation"]').first().click()
    await page.waitForURL("**/installation")
    await page.waitForFunction(() => !document.title.startsWith("Tooltip"))
  }

  test.use({ viewport: { width: 1440, height: 700 } })

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/tooltip")
  })

  test("A first visit scrolls the current link into view", async ({ page }) => {
    const revealed = () =>
      page.locator(sidebar).evaluate((aside) => {
        const frame = aside.getBoundingClientRect()
        const link = aside.querySelector('[aria-current="page"]').getBoundingClientRect()
        return {
          scrolled: aside.scrollTop > 0,
          inside: link.top >= frame.top && link.bottom <= frame.bottom,
        }
      })
    await expect.poll(revealed).toEqual({ scrolled: true, inside: true })
  })

  test("Revealing the current link leaves the page at the top", async ({ page }) => {
    await expect.poll(() => scrollTop(page)).toBeGreaterThan(0)
    expect(await page.evaluate(() => scrollY)).toBe(0)
  })

  test("Sidebar links visit through Turbo without a full page load", async ({ page }) => {
    await visitButton(page)
    expect(await marked(page)).toBe(true)
  })

  test("The sidebar keeps its scroll position across a Turbo visit", async ({ page }) => {
    const before = await visitButton(page)
    expect(Math.abs((await scrollTop(page)) - before)).toBeLessThanOrEqual(1)
  })

  test("The new page marks its own link as current", async ({ page }) => {
    await visitButton(page)
    expect(await currentHref(page)).toBe("/components/button")
  })

  test("The sidebar keeps its scroll position across a reload", async ({ page }) => {
    const before = await visitButton(page)
    await page.reload()
    await titled(page, "Button")
    await expect.poll(async () => Math.abs((await scrollTop(page)) - before)).toBeLessThanOrEqual(1)
  })

  // LAYOUT-7: the saved position shows the Button link, so the restored page reveals its own.
  test("Going back reveals the current link when the saved position leaves it out", async ({
    page,
  }) => {
    await reloadThenBack(page)
    const inside = () =>
      page.locator(sidebar).evaluate((aside) => {
        const frame = aside.getBoundingClientRect()
        const link = aside.querySelector('[aria-current="page"]').getBoundingClientRect()
        return link.top >= frame.top && link.bottom <= frame.bottom
      })
    await expect.poll(inside).toBe(true)
  })

  test("Going back marks the earlier page's link as current", async ({ page }) => {
    await reloadThenBack(page)
    expect(await currentHref(page)).toBe("/components/tooltip")
  })

  test("A visit drops the components page stylesheet and keeps root-absolute assets", async ({
    page,
  }) => {
    await visitInstallation(page)
    const assets = await page
      .locator('head link[rel="stylesheet"]')
      .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("href")))
    expect(
      assets.every((href) => href.startsWith("/assets/") || href.startsWith("http")),
      JSON.stringify(assets),
    ).toBe(true)
    expect(
      assets.some((href) => href.includes("components")),
      JSON.stringify(assets),
    ).toBe(false)
  })

  test("Header links also visit through Turbo", async ({ page }) => {
    await visitInstallation(page)
    expect(await marked(page)).toBe(true)
  })

  test("Same-page refreshes morph", async ({ page }) => {
    await visitInstallation(page)
    await expect(page.locator('meta[name="turbo-refresh-method"]')).toHaveAttribute(
      "content",
      "morph",
    )
  })
})

// The kit skips Turbo's lang and dir writes that hold the value the root has already
// (helpers/root_language); a page in another language still takes its own.
test.describe("The root's lang and dir across Turbo visits", () => {
  const watchRoot = (page) =>
    page.evaluate(() => {
      window.rootWrites = []
      new MutationObserver((records) =>
        window.rootWrites.push(...records.map((record) => record.attributeName)),
      ).observe(document.documentElement, { attributes: true, attributeFilter: ["lang", "dir"] })
    })
  const turboVisit = (page, path) =>
    page.evaluate(
      (path) =>
        new Promise((done) => {
          document.addEventListener("turbo:load", done, { once: true })
          window.Turbo.visit(path)
        }),
      path,
    )

  test("A visit to a page in the same language leaves them as they are", async ({ page }) => {
    await visit(page, "components/tooltip")
    await watchRoot(page)
    await turboVisit(page, "/components/button.html")
    await expect(page).toHaveTitle(/^Button/)
    expect(await page.evaluate(() => window.rootWrites)).toEqual([])
  })

  test("A visit to a page in another language takes its lang and dir, and the next gives them back", async ({
    page,
  }) => {
    await page.route("**/components/button.html", async (route) => {
      const response = await route.fetch()
      const body = (await response.text()).replace('<html lang="en">', '<html lang="ar" dir="rtl">')
      await route.fulfill({ response, body })
    })
    await visit(page, "components/tooltip")
    const root = page.locator("html")
    await turboVisit(page, "/components/button.html")
    await expect(root).toHaveAttribute("lang", "ar")
    await expect(root).toHaveAttribute("dir", "rtl")
    await turboVisit(page, "/components/tooltip.html")
    await expect(root).toHaveAttribute("lang", "en")
    await expect(root).not.toHaveAttribute("dir")
  })
})
