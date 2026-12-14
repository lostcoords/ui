import { expect, ready, test, visit } from "./support.js"

// The examples on the field page: "File drop" (#example-6), "Limits, a list and a preview"
// (#example-7: images, 5 MB each, 12 MB together, 1600 px) and "Limits on a file field"
// (#example-8).
const zone = (page) => page.locator("#example-7 [data-slot=file-drop]")
const input = (page) => zone(page).locator("input[type=file]")
const names = (page) => zone(page).locator("[data-slot=file-drop-name]")

async function wrapInForm(page) {
  await zone(page).evaluate((zone) => {
    const form = document.createElement("form")
    zone.before(form)
    form.append(zone)
  })
  await ready(page)
}

const submitted = (page) =>
  input(page).evaluate(({ form, name }) => new FormData(form).getAll(name).map((file) => file.name))

// A PNG of the given size, drawn by the browser, so a test can pick a photo of any dimensions.
async function image(page, name, width, height, type = "image/png") {
  const data = await page.evaluate(
    ([width, height, type]) => {
      const canvas = document.createElement("canvas")
      canvas.width = width
      canvas.height = height
      const context = canvas.getContext("2d")
      context.fillStyle = "rgb(200, 30, 30)"
      context.fillRect(0, 0, width, height)
      return canvas.toDataURL(type).split(",")[1]
    },
    [width, height, type],
  )
  return { name, mimeType: type, buffer: Buffer.from(data, "base64") }
}

const bytes = (name, size) => ({
  name,
  mimeType: "image/gif",
  buffer: Buffer.alloc(size, 1),
})

test.describe("file drop", () => {
  test.beforeEach(async ({ page }) => {
    await visit(page, "components/field")
  })

  test("picked files are listed with a thumbnail, and again adds to the list", async ({ page }) => {
    await input(page).setInputFiles([await image(page, "a.png", 40, 30)])
    await expect(names(page)).toHaveText(["a.jpg"])
    await expect(zone(page).locator("[data-slot=file-drop-thumb]")).toBeVisible()
    await input(page).setInputFiles([await image(page, "b.png", 40, 30)])
    await expect(names(page)).toHaveText(["a.jpg", "b.jpg"])
    await expect(input(page)).toHaveJSProperty("files.length", 2)
  })

  test("reset discards files and errors unless the form cancels it @LCUI-127-reset", async ({
    page,
  }) => {
    await wrapInForm(page)
    const error = zone(page).locator("[data-slot=file-drop-error]")
    await input(page).setInputFiles([bytes("first.gif", 10), bytes("big.gif", 6 * 1024 * 1024)])
    await expect(error).toBeVisible()
    await input(page).evaluate(({ form }) => {
      form.addEventListener("reset", (event) => event.preventDefault(), { once: true })
      form.reset()
    })
    await expect(names(page)).toHaveText(["first.gif"])
    await input(page).evaluate(({ form }) => form.reset())
    await expect(error).toBeHidden()
    await expect(names(page)).toHaveCount(0)
    await input(page).setInputFiles(bytes("second.gif", 10))
    await expect(names(page)).toHaveText(["second.gif"])
    expect(await submitted(page)).toEqual(["second.gif"])
  })

  test("a reset discards both a pending resize and the pick behind it @LCUI-127-resize", async ({
    page,
  }) => {
    await wrapInForm(page)
    await page.evaluate(() => {
      // Failed decoding keeps the original file. Hold it until the next batch is ready.
      window.createImageBitmap = () =>
        new Promise((_, reject) => {
          window.failDecode = reject
        })
    })
    await input(page).setInputFiles(await image(page, "first.png", 20, 10))
    await page.waitForFunction(() => window.failDecode !== undefined)
    await input(page).setInputFiles(bytes("queued.gif", 10))
    await input(page).evaluate(({ form }) => form.reset())
    await input(page).setInputFiles(bytes("second.gif", 10))
    await expect(names(page)).toHaveText(["second.gif"])
    await page.evaluate(() => window.failDecode())
    expect(await submitted(page)).toEqual(["second.gif"])
    await expect(names(page)).toHaveText(["second.gif"])
  })

  test("a replaced picker cannot inherit a pending resize @LCUI-149-files", async ({ page }) => {
    await wrapInForm(page)
    await input(page).setInputFiles(bytes("original.gif", 10))
    await expect(names(page)).toHaveText(["original.gif"])
    await page.evaluate(() => {
      window.createImageBitmap = () =>
        new Promise((_, reject) => {
          window.failDecode = reject
        })
    })
    await input(page).setInputFiles(await image(page, "pending.png", 20, 10))
    await page.waitForFunction(() => window.failDecode !== undefined)
    await input(page).evaluate((field) => {
      const fresh = field.cloneNode()
      fresh.value = ""
      field.replaceWith(fresh)
    })
    await input(page).setInputFiles(bytes("new.gif", 10))
    await page.evaluate(() => window.failDecode())
    await names(page).filter({ hasText: "new.gif" }).waitFor()
    expect(await submitted(page)).toEqual(["new.gif"])
    await expect(names(page)).toHaveText(["new.gif"])
  })

  // A long name truncates inside the zone (LCUI-91): its row and the remove button stay within the dashed edge.
  for (const width of [390, 1440]) {
    test(`a long file name stays inside the zone at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      const long = `${"a-very-long-photo-name-".repeat(8)}.gif`
      await input(page).setInputFiles([bytes(long, 10)])
      await expect(names(page)).toHaveCount(1)
      const edge = await zone(page).evaluate((el) => el.getBoundingClientRect().right)
      const remove = await zone(page).locator("[data-slot=file-drop-remove]").boundingBox()
      const name = await names(page).evaluate((el) => ({
        right: el.getBoundingClientRect().right,
        clipped: el.scrollWidth > el.clientWidth,
      }))
      expect(remove.x + remove.width, JSON.stringify({ edge, remove })).toBeLessThan(edge)
      expect(name.right, JSON.stringify({ edge, name })).toBeLessThan(edge)
      expect(name.clipped).toBe(true)
    })
  }

  test("a row's button takes that file out, and the input follows", async ({ page }) => {
    await input(page).setInputFiles([
      await image(page, "a.png", 40, 30),
      await image(page, "b.png", 41, 30),
    ])
    await zone(page).getByRole("button", { name: "Remove a.jpg" }).click()
    await expect(names(page)).toHaveText(["b.jpg"])
    expect(
      await input(page).evaluate((element) => [...element.files].map((file) => file.name)),
    ).toEqual(["b.jpg"])
    await zone(page).getByRole("button", { name: "Remove b.jpg" }).click()
    await expect(zone(page)).not.toHaveAttribute("data-filled", "")
  })

  test("removing a row while a new file is queued keeps the new file", async ({ page }) => {
    await input(page).setInputFiles([bytes("old.gif", 10)])
    await expect(names(page)).toHaveText(["old.gif"])
    // Queue both edits in the same turn so removal always precedes the new row rendering.
    await zone(page).evaluate((zone) => {
      const input = zone.querySelector("input[type=file]")
      const transfer = new DataTransfer()
      transfer.items.add(new File(["gif"], "new.gif", { type: "image/gif" }))
      input.files = transfer.files
      input.dispatchEvent(new Event("change", { bubbles: true }))
      zone.querySelector("[data-slot=file-drop-remove]").click()
    })
    await expect(names(page)).toHaveText(["new.gif"])
    expect(await input(page).evaluate((el) => [...el.files].map((file) => file.name))).toEqual([
      "new.gif",
    ])
  })

  test("a file over max-bytes, and one past max-total, are left out with a message", async ({
    page,
  }) => {
    // GIFs are not shrunk, so their size is the size sent.
    await input(page).setInputFiles([bytes("huge.gif", 6 * 1024 * 1024), bytes("a.gif", 1024)])
    await expect(names(page)).toHaveText(["a.gif"])
    await expect(zone(page).locator("[data-slot=file-drop-error]")).toHaveText(
      "huge.gif is over 5 MB.",
    )

    await input(page).setInputFiles([bytes("b.gif", 4 * 1024 * 1024)])
    await input(page).setInputFiles([bytes("c.gif", 4 * 1024 * 1024)])
    await input(page).setInputFiles([bytes("d.gif", 4 * 1024 * 1024 + 1)])
    await expect(names(page)).toHaveText(["a.gif", "b.gif", "c.gif"])
    await expect(zone(page).locator("[data-slot=file-drop-error]")).toContainText(
      "d.gif would take",
    )
    // A good pick clears the message.
    await zone(page).getByRole("button", { name: "Remove a.gif" }).click()
    await input(page).setInputFiles([bytes("e.gif", 10)])
    await expect(zone(page).locator("[data-slot=file-drop-error]")).toBeHidden()
  })

  test("the same file twice is one, and a file of another type is refused", async ({ page }) => {
    // The same file has the same modified time each time it is picked.
    const pick = () =>
      input(page).evaluate((element) => {
        const transfer = new DataTransfer()
        transfer.items.add(new File(["gif"], "a.gif", { type: "image/gif", lastModified: 1 }))
        element.files = transfer.files
        element.dispatchEvent(new Event("change", { bubbles: true }))
      })
    await pick()
    await expect(names(page)).toHaveCount(1)
    await pick()
    await expect(names(page)).toHaveCount(1)
    await input(page).setInputFiles([
      { name: "n.txt", mimeType: "text/plain", buffer: Buffer.from("x") },
    ])
    await expect(zone(page).locator("[data-slot=file-drop-error]")).toHaveText(
      "n.txt isn't a file type this field accepts.",
    )
    await expect(names(page)).toHaveCount(1)
  })

  test("max-edge draws a large image smaller, without its metadata, and the form hears it once", async ({
    page,
  }) => {
    await page.evaluate(() => {
      window.heard = []
      document.addEventListener("change", (event) => {
        if (event.target.matches("#example-7 input[type=file]"))
          window.heard.push([...event.target.files].map((file) => file.name))
      })
    })
    await input(page).setInputFiles([await image(page, "big.png", 3200, 2400)])
    await expect(names(page)).toHaveText(["big.jpg"])
    const picked = await input(page).evaluate(async (element) => {
      const file = element.files[0]
      const bitmap = await createImageBitmap(file)
      return { type: file.type, width: bitmap.width, height: bitmap.height }
    })
    expect(picked).toEqual({ type: "image/jpeg", width: 1600, height: 1200 })
    expect(await page.evaluate(() => window.heard)).toEqual([["big.jpg"]])
  })

  test("a small image is drawn again as it is, a GIF goes as it is", async ({ page }) => {
    await input(page).setInputFiles([bytes("a.gif", 100)])
    expect(await input(page).evaluate((element) => element.files[0].type)).toBe("image/gif")
    await zone(page).getByRole("button", { name: "Remove a.gif" }).click()
    await input(page).setInputFiles([await image(page, "s.png", 40, 30)])
    expect(
      await input(page).evaluate(async (element) => {
        const bitmap = await createImageBitmap(element.files[0])
        return [bitmap.width, bitmap.height]
      }),
    ).toEqual([40, 30])
  })

  test("a file field with limits refuses and shrinks the same way", async ({ page }) => {
    const field = page.locator("#example-8 input[type=file]")
    await field.setInputFiles([await image(page, "big.png", 3200, 2400)])
    await expect
      .poll(() =>
        field.evaluate(async (element) => {
          const file = element.files[0]
          const bitmap = await createImageBitmap(file)
          return [file.name, bitmap.width]
        }),
      )
      .toEqual(["big.jpg", 1600])
    await field.setInputFiles([bytes("huge.gif", 6 * 1024 * 1024)])
    await expect.poll(() => field.evaluate((element) => element.files[0].name)).toBe("big.jpg")
    expect(await field.evaluate((element) => element.files.length)).toBe(1)
  })
})

test.describe("upload progress", () => {
  test("a form with a file goes by XHR, shows progress, and Turbo renders the stream", async ({
    page,
  }) => {
    await visit(page, "components/toast")
    let answer
    const waiting = new Promise((resolve) => {
      answer = resolve
    })
    let headers
    await page.route("**/lc-test/photo", async (route) => {
      headers = route.request().headers()
      await waiting
      route.fulfill({
        status: 200,
        contentType: "text/vnd.turbo-stream.html",
        body: '<turbo-stream action="append" target="fixture"><template><p id="sent">Sent</p></template></turbo-stream>',
      })
    })
    await page.evaluate(() => {
      const box = document.createElement("div")
      box.id = "fixture"
      box.innerHTML =
        '<form id="fixture-form" action="/lc-test/photo" method="post" enctype="multipart/form-data"><input type="file" name="photo" aria-label="Photo" data-lc-upload-label="Uploading"><button>Send</button></form>'
      document.querySelector("main").append(box)
    })
    await ready(page)
    await page
      .getByLabel("Photo")
      .setInputFiles({ name: "a.png", mimeType: "image/png", buffer: Buffer.from("png") })
    await page.getByRole("button", { name: "Send" }).click()
    await expect(page.locator("#fixture-form")).toHaveAttribute("data-lc-uploading", "")
    await expect(page.locator("#lc-toast-live-polite")).toContainText("Uploading")
    expect(headers["x-turbo-request-id"]).toMatch(/[0-9a-f-]{36}/)
    expect(headers.accept).toContain("text/vnd.turbo-stream.html")
    answer()
    await expect(page.locator("#sent")).toHaveText("Sent")
    await expect(page.locator("#fixture-form")).not.toHaveAttribute("data-lc-uploading", "")
  })

  test("a redirect answer is visited as Turbo would", async ({ page }) => {
    await visit(page, "components/toast")
    await page.route("**/lc-test/photo", (route) =>
      route.continue({ url: new URL("/components/avatar.html", page.url()).href }),
    )
    await page.evaluate(() => {
      const box = document.createElement("div")
      box.innerHTML =
        '<form id="fixture-form" action="/lc-test/photo" method="post" enctype="multipart/form-data"><input type="file" name="photo" aria-label="Photo" data-lc-upload-label="Uploading"><button>Send</button></form>'
      document.querySelector("main").append(box)
    })
    await ready(page)
    await page
      .getByLabel("Photo")
      .setInputFiles({ name: "a.png", mimeType: "image/png", buffer: Buffer.from("png") })
    await page.getByRole("button", { name: "Send" }).click()
    await expect(page).toHaveURL(/components\/avatar/)
  })

  test("a redirect back to the form's own address is still a redirect", async ({ page }) => {
    await visit(page, "components/toast")
    const errors = []
    page.on("console", (message) => message.type() === "error" && errors.push(message.text()))
    await page.evaluate(() => {
      // What XHR reports of a 303 to the form's own address: a 200 page at the url it sent to. The
      // static server can't redirect, so the request goes as a GET, which it answers with the page.
      window.XMLHttpRequest = class extends XMLHttpRequest {
        open(_method, url) {
          super.open("GET", url)
        }
      }
      const box = document.createElement("div")
      box.innerHTML =
        '<form id="fixture-form" action="/components/toast" method="post" enctype="multipart/form-data"><input type="file" name="photo" aria-label="Upload to self"><button>Send</button></form>'
      document.querySelector("main").append(box)
    })
    await ready(page)
    await page
      .getByLabel("Upload to self")
      .setInputFiles({ name: "a.png", mimeType: "image/png", buffer: Buffer.from("png") })
    await page.getByRole("button", { name: "Send" }).click()
    await expect(page.locator("#fixture-form")).toHaveCount(0)
    expect(errors.join("\n")).not.toContain("must redirect")
  })
})
