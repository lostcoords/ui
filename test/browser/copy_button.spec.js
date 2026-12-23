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
    await expect(stage.locator(".lc-copy")).toHaveAttribute("data-state", "copied")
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
              await new Promise((resolve, reject) => {
                window.copyTest.resolve = resolve
                window.copyTest.reject = reject
              })
            }
          },
        },
      })
    }, mode)
    await visit(page, "components/copy_button")
    if (!resets)
      await page
        .locator(".lc-copy")
        .evaluateAll((roots) =>
          roots.forEach((root) => root.setAttribute("data-lc-copy-reset-after", "600000")),
        )
    const root = page.locator("#example-0 .lc-copy").first()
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

  const shareProject = async (page) => {
    await open(page, "pending")
    const trigger = page.getByRole("button", { name: "Share project" })
    await trigger.click()
    const dialog = page.getByRole("dialog", { name: "Share project" })
    const button = dialog.getByRole("button", { name: "Copy link" })
    await button.press("Enter")
    await expect(button).toHaveAttribute("aria-busy", "true")
    return { dialog, trigger }
  }

  for (const outcome of ["resolve", "reject"]) {
    const success = outcome === "resolve"
    test(`Late ${success ? "success" : "denial"} goes to the page once @LCUI-194-${outcome}`, async ({
      page,
    }) => {
      const { dialog, trigger } = await shareProject(page)
      await page.keyboard.press("Escape")
      await expect(dialog).toHaveCount(0)
      const field = page.locator("#example-1 input").first()
      await field.focus()
      await page.evaluate((outcome) => window.copyTest[outcome](), outcome)
      const message = success ? "Link copied" : "Couldn’t copy the link."
      const toast = page.locator("[data-slot=toast]")
      await expect(toast).toHaveCount(1)
      await expect(toast.locator("[data-slot=toast-message]")).toHaveText(message)
      await expect(page.locator('[id^="lc-toast-live-"]').filter({ hasText: message })).toHaveCount(
        1,
      )
      await expect(field).toBeFocused()
      await expect(toast).not.toContainText("example.com")
      if (success) await trigger.click()
      else await toast.getByRole("button", { name: "Retry" }).click()
      await expect(dialog.locator(".lc-copy")).toHaveAttribute("data-state", "idle")
      await expect(dialog.getByRole("status")).toBeEmpty()
      await expect(dialog.locator("[data-slot=copy-fallback]")).toBeHidden()
      if (!success) {
        await setMode(page, "success")
        await dialog.getByRole("button", { name: "Copy link" }).click()
        await expect(dialog.getByRole("status")).toHaveText("Link copied")
        await expect(toast).toHaveCount(0)
      }
    })

    test(`${success ? "Success" : "Denial"} in the open dialog stays with the button`, async ({
      page,
    }) => {
      const { dialog, trigger } = await shareProject(page)
      if (success) {
        await page.keyboard.press("Escape")
        await expect(dialog).toHaveCount(0)
        await trigger.click()
      }
      const close = dialog.getByRole("button", { name: "Close" })
      await close.focus()
      await page.evaluate((outcome) => window.copyTest[outcome](), outcome)
      await expect(dialog.locator(".lc-copy")).toHaveAttribute(
        "data-state",
        success ? "copied" : "error",
      )
      await expect(dialog.getByRole("status")).not.toBeEmpty()
      await expect(page.locator("[data-slot=toast]")).toHaveCount(0)
      await expect(close).toBeFocused()
    })
  }

  test("A clipboard result cannot follow a visit to another page", async ({ page }) => {
    const { dialog } = await shareProject(page)
    await page.keyboard.press("Escape")
    await expect(dialog).toHaveCount(0)
    await page.evaluate(() => window.Turbo.visit("/components/toast.html"))
    await expect(page.locator("h1")).toHaveText("Toast")
    await page.evaluate(() => window.copyTest.resolve())
    await expect(page.locator("[data-slot=toast]").filter({ hasText: "Link copied" })).toHaveCount(
      0,
    )
  })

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

  test("Below its breakpoint an icon-only copy button is a square with its icon in the middle", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await visit(page, "components/copy_button")
    const button = page.locator(".lc-copy--icon-until-sm > button").first()
    const offset = await button.evaluate((node) => {
      const box = node.getBoundingClientRect()
      const icon = node.querySelector("svg").getBoundingClientRect()
      return {
        width: box.width - box.height,
        inline: icon.left + icon.width / 2 - (box.left + box.width / 2),
        block: icon.top + icon.height / 2 - (box.top + box.height / 2),
      }
    })
    expect(Math.abs(offset.width)).toBeLessThan(0.5)
    expect(Math.abs(offset.inline)).toBeLessThan(0.5)
    expect(Math.abs(offset.block)).toBeLessThan(0.5)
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
    const content = root.locator('[data-slot="copy-content"]')
    await expect(content).toHaveText("Copied")
    await expect(root.locator('path[data-copy-state="copied"]')).toHaveCSS("display", "inline")
    await expect(root.locator('path[data-copy-state="idle"]')).toHaveCSS("display", "none")
    await expect(content).toHaveCSS("animation-name", /lc-copy-swap/)
  })

  // One content per button: its label and icon follow the state, and come back once it resets.
  test("The one content takes each state's label and icon", async ({ page }) => {
    const { root, button } = await open(page, "error", { resets: true })
    const content = root.locator('[data-slot="copy-content"]')
    await expect(button.locator('[data-slot="copy-content"]')).toHaveCount(1)
    await button.click()
    await expect(root).toHaveAttribute("data-state", "error")
    await expect(content).toHaveText("Retry")
    await expect(root.locator('path[data-copy-state="error"]')).toHaveCSS("display", "inline")
    await expect(root).toHaveAttribute("data-state", "idle")
    await expect(content).toHaveText("Copy")
    await expect(root.locator('path[data-copy-state="idle"]')).toHaveCSS("display", "inline")
  })

  test("A copy button that arrives after load copies, with no controller", async ({ page }) => {
    const { root } = await open(page)
    await root.evaluate((root) => {
      const copy = root.cloneNode(true)
      copy.id = "copy-added"
      document.querySelector("main").append(copy)
    })
    const added = page.locator("#copy-added")
    expect(await page.locator(".lc-copy[data-controller], .lc-copy [data-action]").count()).toBe(0)
    await added.getByRole("button").click()
    await expect(added).toHaveAttribute("data-state", "copied")
    await expect(added.getByRole("status")).toHaveText("Copied")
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
    await expect(status).toContainText("Couldn't copy")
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

  // As window.prompt once did: the text the clipboard refused, selected, to copy by hand.
  const selected = (field) =>
    field.evaluate(
      (field) =>
        document.activeElement === field &&
        field.selectionStart === 0 &&
        field.selectionEnd === field.value.length,
    )

  test("A refused copy leaves the text in a field beside Retry, selected, until the next press", async ({
    page,
  }) => {
    const { root, button } = await open(page, "error", { resets: true })
    const field = root.getByRole("textbox", { name: "Text to copy" })
    await expect(field).toBeHidden()
    await button.click()
    await expect(root).toHaveAttribute("data-state", "error")
    await expect(field).toBeVisible()
    await expect(field).toHaveValue("https://ui.lostcoords.com")
    await expect(field).toHaveJSProperty("readOnly", true)
    expect(await selected(field)).toBe(true)
    const [fieldBox, buttonBox] = await Promise.all([field.boundingBox(), button.boundingBox()])
    expect(fieldBox.x + fieldBox.width).toBeLessThanOrEqual(buttonBox.x)

    // The button reads Copy again after a moment; the text stays, and selects itself on focus.
    await expect(root).toHaveAttribute("data-state", "idle")
    await expect(field).toBeVisible()
    await button.focus()
    await field.focus()
    expect(await selected(field)).toBe(true)

    await setMode(page, "success")
    await button.click()
    await expect(root).toHaveAttribute("data-state", "copied")
    await expect(field).toBeHidden()
  })

  test("a late refusal offers the fallback without taking focus back @LCUI-146-focus", async ({
    page,
  }) => {
    const { root, button } = await pressPending(page)
    await tab(page)
    await expect(button).not.toBeFocused()
    const next = await page.evaluateHandle(() => document.activeElement)
    await page.evaluate(() => window.copyTest.reject(new DOMException("Denied", "NotAllowedError")))
    await expect(root.getByRole("textbox", { name: "Text to copy" })).toBeVisible()
    expect(await next.evaluate((element) => document.activeElement === element)).toBe(true)
  })

  test("Enter in the fallback field submits no form around it", async ({ page }) => {
    const { root, button } = await open(page, "error")
    await root.evaluate((root) => {
      const form = document.createElement("form")
      form.addEventListener("submit", (event) => {
        event.preventDefault()
        window.submitted = true
      })
      root.before(form)
      form.append(root)
    })
    await button.click()
    const field = root.getByRole("textbox", { name: "Text to copy" })
    await expect(field).toBeFocused()
    await page.keyboard.press("Enter")
    await button.focus()
    expect(await page.evaluate(() => window.submitted ?? false)).toBe(false)
  })

  test("A refused copy from a field selects the field", async ({ page }) => {
    await open(page, "error")
    const stage = page.locator("#example-1 [data-example-preview]")
    await stage.getByRole("button").click()
    await expect(stage.locator(".lc-copy")).toHaveAttribute("data-state", "error")
    expect(await selected(stage.getByRole("textbox", { name: "Share link" }))).toBe(true)
    await expect(stage.locator("[data-slot=copy-fallback]")).toHaveCount(0)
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
    const iconRoot = page.locator("#example-0 .lc-copy").nth(2)
    await iconRoot.getByRole("button", { name: "Copy link", exact: true }).click()
    await expect(iconRoot.getByRole("status")).toHaveText("Copied")
  })

  test("Disabled copy controls remain native disabled buttons", async ({ page }) => {
    await open(page)
    await expect(page.locator("#example-0 .lc-copy").nth(3).getByRole("button")).toBeDisabled()
  })
})

test.describe("sharing", () => {
  // Replaces the share sheet and the clipboard with ones that record what they are given. share is
  // "shared", "dismissed" (AbortError), "refused" (NotAllowedError) or null for a browser without
  // the sheet; canShare: false says it can't share this data. Rejections the page leaves unhandled
  // and its errors are kept too.
  const open = async (page, share, { canShare = true } = {}) => {
    await page.addInitScript(
      ({ share, canShare }) => {
        window.shareTest = { shared: [], copied: [], events: [], unhandled: [] }
        window.addEventListener("unhandledrejection", (event) =>
          window.shareTest.unhandled.push(String(event.reason)),
        )
        const errors = { dismissed: "AbortError", refused: "NotAllowedError" }
        Object.defineProperty(navigator, "share", {
          configurable: true,
          value: share
            ? async (data) => {
                window.shareTest.shared.push(data)
                if (errors[share]) throw new DOMException("No", errors[share])
              }
            : undefined,
        })
        Object.defineProperty(navigator, "canShare", {
          configurable: true,
          value: share ? () => canShare : undefined,
        })
        Object.defineProperty(navigator, "clipboard", {
          configurable: true,
          value: { writeText: async (text) => window.shareTest.copied.push(text) },
        })
        for (const type of ["lc-copy:shared", "lc-copy:copied", "lc-copy:error"])
          document.addEventListener(type, () => window.shareTest.events.push(type))
      },
      { share, canShare },
    )
    const errors = []
    page.on("pageerror", (error) => errors.push(error.message))
    await visit(page, "components/copy_button")
    await page
      .locator(".lc-copy")
      .evaluateAll((roots) =>
        roots.forEach((root) => root.setAttribute("data-lc-copy-reset-after", "600000")),
      )
    const root = page.locator("#example-3 .lc-copy").first()
    const button = root.getByRole("button", { name: "Share", exact: true })
    const record = () => page.evaluate(() => window.shareTest)
    return { root, button, record, errors }
  }

  test("The share sheet gets the title, text and URL, and the button stays as it was", async ({
    page,
  }) => {
    const { root, button, record } = await open(page, "shared")
    await button.click()
    await expect.poll(async () => (await record()).events).toEqual(["lc-copy:shared"])
    const { shared, copied } = await record()
    expect(shared).toEqual([
      { title: "lostcoords-ui", text: "A Rails UI kit", url: "https://ui.lostcoords.com" },
    ])
    expect(copied).toEqual([])
    await expect(root).toHaveAttribute("data-state", "idle")
    await expect(button).not.toHaveAttribute("aria-busy")
  })

  test("Closing the share sheet is no error and leaves nothing unhandled", async ({ page }) => {
    const { root, button, record, errors } = await open(page, "dismissed")
    await button.click()
    await expect.poll(async () => (await record()).shared.length).toBe(1)
    await expect(button).not.toHaveAttribute("aria-busy")
    await expect(root).toHaveAttribute("data-state", "idle")
    await expect(root.getByRole("status")).toHaveText("")
    const { copied, events, unhandled } = await record()
    expect({ copied, events, unhandled, errors }).toEqual({
      copied: [],
      events: [],
      unhandled: [],
      errors: [],
    })
  })

  test("A browser that refuses to share copies the link instead", async ({ page }) => {
    const { root, button, record } = await open(page, "refused")
    await button.click()
    await expect(root).toHaveAttribute("data-state", "copied")
    await expect(root.getByRole("status")).toHaveText("Copied")
    const { copied, unhandled } = await record()
    expect({ copied, unhandled }).toEqual({ copied: ["https://ui.lostcoords.com"], unhandled: [] })
  })

  test("Without a share sheet the button copies the link and says so", async ({ page }) => {
    const { root, button, record } = await open(page, null)
    await button.click()
    await expect(root).toHaveAttribute("data-state", "copied")
    await expect(root.getByRole("status")).toHaveText("Copied")
    expect((await record()).copied).toEqual(["https://ui.lostcoords.com"])
  })

  test("Data the browser can't share is copied", async ({ page }) => {
    const { root, button, record } = await open(page, "shared", { canShare: false })
    await button.click()
    await expect(root).toHaveAttribute("data-state", "copied")
    const { shared, copied } = await record()
    expect({ shared, copied }).toEqual({ shared: [], copied: ["https://ui.lostcoords.com"] })
  })

  test("A failed copy after a refused share shows the retry state", async ({ page }) => {
    const { root, button, record } = await open(page, "refused")
    await page.evaluate(() => {
      navigator.clipboard.writeText = async () => {
        throw new DOMException("Denied", "NotAllowedError")
      }
    })
    await button.click()
    await expect(root).toHaveAttribute("data-state", "error")
    expect((await record()).unhandled).toEqual([])
  })
})

test.describe("sharing files and laying the button out", () => {
  // A share sheet that records the names of the files it is given, and that takes files only when
  // files is true.
  const open = async (page, { files = true } = {}) => {
    await page.addInitScript((files) => {
      window.shareTest = { shared: [] }
      Object.defineProperty(navigator, "share", {
        configurable: true,
        value: async (data) => {
          window.shareTest.shared.push({ ...data, files: data.files?.map((file) => file.name) })
        },
      })
      Object.defineProperty(navigator, "canShare", {
        configurable: true,
        value: (data) => files || !data.files,
      })
    }, files)
    await visit(page, "components/copy_button")
    const host = page.locator("#example-5 [data-controller~=share-picture]")
    // The page draws its picture as it connects, before anyone presses Share.
    await expect
      .poll(() =>
        host.evaluate(
          (element) =>
            window.Stimulus.getControllerForElementAndIdentifier(element, "share-picture")?.picture
              ?.name,
        ),
      )
      .toBe("result.png")
    return host.getByRole("button", { name: "Share the result" })
  }
  const shared = (page) => page.evaluate(() => window.shareTest.shared)

  test("lc-copy:before-share adds a picture to what the share sheet gets", async ({ page }) => {
    const button = await open(page)
    await button.click()
    await expect
      .poll(() => shared(page))
      .toEqual([
        {
          text: "Hana pays this time",
          url: "https://ui.lostcoords.com/components/copy_button",
          files: ["result.png"],
        },
      ])
  })

  test("Where the share sheet takes no files, it gets the text and link alone", async ({
    page,
  }) => {
    const button = await open(page, { files: false })
    await button.click()
    await expect
      .poll(() => shared(page))
      .toEqual([
        { text: "Hana pays this time", url: "https://ui.lostcoords.com/components/copy_button" },
      ])
  })

  test("A listener that cancels lc-copy:before-share downloads the picture where it can't be shared", async ({
    page,
  }) => {
    await open(page, { files: false })
    const host = page.locator("#example-6 [data-controller~=share-picture]")
    await expect
      .poll(() =>
        host.evaluate(
          (element) =>
            window.Stimulus.getControllerForElementAndIdentifier(element, "share-picture")?.picture
              ?.name,
        ),
      )
      .toBe("result.png")
    const download = page.waitForEvent("download")
    await host.getByRole("button", { name: "Share the result" }).click()
    expect((await download).suggestedFilename()).toBe("result.png")
    // Nothing was shared and nothing copied: the listener took the press over.
    expect(await shared(page)).toEqual([])
    await expect(host.locator("[data-slot=copy]")).not.toHaveAttribute("data-state", "copied")
  })

  test("block: makes the button itself as wide as its row", async ({ page }) => {
    await visit(page, "components/copy_button")
    const root = page.locator("#example-4 .lc-copy").first()
    const row = await root.evaluate((element) => element.parentElement.clientWidth)
    const button = await root.getByRole("button").boundingBox()
    expect(Math.abs(button.width - row)).toBeLessThan(1)
  })

  test("icon_only_until: :sm is a square of its icon on a phone, and keeps its name", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 800 })
    await visit(page, "components/copy_button")
    const root = page.locator("#example-4 .lc-copy").nth(1)
    const button = root.getByRole("button", { name: "Invite", exact: true })
    await expect(root.locator("[data-slot=copy-text]")).toBeHidden()
    const box = await button.boundingBox()
    expect(Math.abs(box.width - box.height)).toBeLessThan(1)

    await page.setViewportSize({ width: 1024, height: 800 })
    await expect(root.locator("[data-slot=copy-text]")).toBeVisible()
    expect((await button.boundingBox()).width).toBeGreaterThan(box.width)
  })
})

test.describe("a status apart from the label", () => {
  test("keep_label: holds the idle label's width in every state, and the status says each in words", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      window.refuse = false
      Object.defineProperty(navigator, "share", { configurable: true, value: undefined })
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: {
          writeText: async () => {
            if (window.refuse) throw new DOMException("Denied", "NotAllowedError")
          },
        },
      })
    })
    await visit(page, "components/copy_button")
    const button = page.locator("#example-2").getByRole("button", { name: "送る", exact: true })
    const root = page.locator("#example-2 .lc-copy").nth(2)
    await root.evaluate((root) => root.setAttribute("data-lc-copy-reset-after", "600000"))
    const text = root.locator("[data-slot=copy-text]")
    // As wide as 送る alone: the content is the icon, its gap and the label.
    const fits = () =>
      root
        .locator("[data-slot=copy-content]")
        .evaluate(
          (content) =>
            Math.abs(
              content.getBoundingClientRect().width -
                content.querySelector("[data-slot=copy-label]").getBoundingClientRect().width,
            ) < 1,
        )
    const { width } = await button.boundingBox()
    expect(await fits()).toBe(true)

    await button.click()
    await expect(root).toHaveAttribute("data-state", "copied")
    await expect(root.getByRole("status")).toHaveText("リンクをコピーしました")
    await expect(text).toHaveText("送る")
    await expect(root.locator('path[data-copy-state="copied"]')).toHaveCSS("display", "inline")
    expect((await button.boundingBox()).width).toBeCloseTo(width, 0)

    await page.evaluate(() => {
      window.refuse = true
    })
    await button.click()
    await expect(root).toHaveAttribute("data-state", "error")
    await expect(root.getByRole("status")).toContainText("コピーできませんでした")
    await expect(text).toHaveText("送る")
    expect((await button.boundingBox()).width).toBeCloseTo(width, 0)
    expect(await fits()).toBe(true)
  })

  test("copied_status: is what the status reads, and the button stays as narrow as its labels", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      window.copied = []
      Object.defineProperty(navigator, "share", { configurable: true, value: undefined })
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText: async (text) => window.copied.push(text) },
      })
    })
    await visit(page, "components/copy_button")
    const stage = page.locator("#example-2")
    const copy = stage.getByRole("button", { name: "コピー", exact: true })
    const share = stage.getByRole("button", { name: "共有", exact: true })
    // Both are held by コピー済み, the widest of their labels: the long status adds nothing.
    const [copyBox, shareBox] = await Promise.all([copy.boundingBox(), share.boundingBox()])
    expect(Math.abs(shareBox.width - copyBox.width)).toBeLessThan(1)

    const root = stage.locator(".lc-copy").nth(1)
    await share.click()
    await expect(root).toHaveAttribute("data-state", "copied")
    await expect(root.getByRole("status")).toHaveText("リンクをコピーしました")
    await expect(root.locator("[data-slot=copy-text]")).toHaveText("コピー済み")
    expect(await page.evaluate(() => window.copied)).toEqual(["https://ui.lostcoords.com"])
    expect((await share.boundingBox()).width).toBeCloseTo(shareBox.width, 0)
  })
})
