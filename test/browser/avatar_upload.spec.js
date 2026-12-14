import { expect, settled, test, visit } from "./support.js"

// The examples: "Pick, crop and preview" (#example-0, no photo yet), "A photo to change or remove"
// (#example-1, a photo and a remove checkbox), "A camera badge and a menu" (#example-2, a photo),
// "Colour and initials until there is a photo" (#example-3) and "Rotate and straighten, with your
// own trigger" (#example-4).
const upload = (page, example = 0) => page.locator(`#example-${example} .lc-avatar-upload`)
const input = (page, example = 0) => upload(page, example).locator("input[type=file]")
const dialog = (page, example = 0) => page.locator(`#example-${example} dialog[id$=-crop]`)
const stage = (page, example = 0) =>
  dialog(page, example).getByRole("application", { name: "Photo position" })

// An 800 × 600 PNG, red on its left half and blue on its right, drawn by the browser.
async function photo(page) {
  const data = await page.evaluate(() => {
    const canvas = document.createElement("canvas")
    canvas.width = 800
    canvas.height = 600
    const context = canvas.getContext("2d")
    context.fillStyle = "rgb(255, 0, 0)"
    context.fillRect(0, 0, 400, 600)
    context.fillStyle = "rgb(0, 0, 255)"
    context.fillRect(400, 0, 400, 600)
    return canvas.toDataURL("image/png").split(",")[1]
  })
  return { name: "holiday.png", mimeType: "image/png", buffer: Buffer.from(data, "base64") }
}

// The file in the input: its name, type and size, and the colour of a few of its pixels: red, blue,
// or clear where the upload shows no photo.
const uploaded = (page, example = 0) =>
  input(page, example).evaluate(async (element) => {
    const file = element.files[0]
    if (!file) return null
    const bitmap = await createImageBitmap(file)
    const canvas = document.createElement("canvas")
    canvas.width = bitmap.width
    canvas.height = bitmap.height
    const context = canvas.getContext("2d")
    context.drawImage(bitmap, 0, 0)
    const at = (x, y) => {
      const [r, , b, a] = context.getImageData(Math.round(x), Math.round(y), 1, 1).data
      if (a < 250) return "clear"
      return r > b ? "red" : "blue"
    }
    const middle = bitmap.height / 2
    return {
      name: file.name,
      type: file.type,
      width: bitmap.width,
      height: bitmap.height,
      left: at(2, middle),
      centre: at(bitmap.width / 2, middle),
      right: at(bitmap.width - 3, middle),
      top: at(bitmap.width / 2, 2),
      bottom: at(bitmap.width / 2, bitmap.height - 3),
      corners: [
        at(1, 1),
        at(bitmap.width - 2, 1),
        at(1, bitmap.height - 2),
        at(bitmap.width - 2, bitmap.height - 2),
      ],
    }
  })

test.describe("avatar upload", () => {
  test.beforeEach(async ({ page }) => {
    await visit(page, "components/avatar_upload")
  })

  test("a picked photo opens the crop, and Use photo puts a square crop in the input and the avatar", async ({
    page,
  }) => {
    await input(page).setInputFiles(await photo(page))
    await expect(dialog(page)).toBeVisible()
    await expect(stage(page)).toBeFocused()

    await dialog(page).getByRole("button", { name: "Use photo" }).click()
    await expect(dialog(page)).toBeHidden()
    const file = await uploaded(page)
    expect(file.name).toMatch(/^holiday\.(webp|jpg)$/)
    expect(["image/webp", "image/jpeg"]).toContain(file.type)
    expect([file.width, file.height]).toEqual([512, 512])
    // The middle square, x 100 to 700: red, the halves' edge at its centre, then blue.
    expect([file.left, file.right]).toEqual(["red", "blue"])
    await expect(upload(page)).toHaveAttribute("data-state", "photo")
    await expect(upload(page).locator("[data-slot=avatar-image]")).toHaveAttribute("src", /^blob:/)
  })

  test("a transparent crop keeps its alpha, and an opaque one is a WebP, or a JPEG where there is none", async ({
    page,
  }) => {
    // WebKit can encode WebP on Linux even when the macOS build cannot.
    const webp = await page.evaluate(
      () =>
        new Promise((resolve) => {
          document
            .createElement("canvas")
            .toBlob((blob) => resolve(blob?.type === "image/webp"), "image/webp")
        }),
    )
    const transparent = await page.evaluate(() => {
      const canvas = document.createElement("canvas")
      canvas.width = 800
      canvas.height = 600
      const context = canvas.getContext("2d")
      context.fillStyle = "rgb(0, 0, 255)"
      context.fillRect(400, 0, 400, 600)
      return canvas.toDataURL("image/png").split(",")[1]
    })
    await input(page).setInputFiles({
      name: "logo.png",
      mimeType: "image/png",
      buffer: Buffer.from(transparent, "base64"),
    })
    await dialog(page).getByRole("button", { name: "Use photo" }).click()
    await expect(dialog(page)).toBeHidden()
    const logo = await uploaded(page)
    expect(logo.type).toBe(webp ? "image/webp" : "image/png")
    expect([logo.left, logo.right]).toEqual(["clear", "blue"])

    await input(page).setInputFiles(await photo(page))
    await dialog(page).getByRole("button", { name: "Use photo" }).click()
    await expect(dialog(page)).toBeHidden()
    const opaque = await uploaded(page)
    expect(opaque.type).toBe(webp ? "image/webp" : "image/jpeg")
  })

  test("the keyboard zooms and moves the crop, and the upload is what the stage shows", async ({
    page,
  }) => {
    await input(page).setInputFiles(await photo(page))
    await expect(stage(page)).toBeFocused()
    for (let press = 0; press < 10; press++) await page.keyboard.press("+")
    await expect(dialog(page).getByRole("slider", { name: "Zoom" })).not.toHaveValue("1")
    // The photo moves left, so the crop moves right: its centre leaves the red half.
    await page.keyboard.press("Shift+ArrowLeft")
    await dialog(page).getByRole("button", { name: "Use photo" }).click()
    await expect(dialog(page)).toBeHidden()

    const file = await uploaded(page)
    // At zoom 2.59 the crop is 231 photo pixels: smaller than 512, so never scaled up.
    expect(file.width).toBe(231)
    expect([file.left, file.centre, file.right]).toEqual(["red", "blue", "blue"])
  })

  test("each arrow moves the photo, with Shift further; minus zooms out and 0 shows it whole", async ({
    page,
  }) => {
    await input(page).setInputFiles(await photo(page))
    await expect(stage(page)).toBeFocused()
    const image = dialog(page).locator("[data-slot=avatar-upload-image]")
    const slider = dialog(page).getByRole("slider", { name: "Zoom" })
    for (let press = 0; press < 4; press++) await page.keyboard.press("+")
    await expect(slider).not.toHaveValue("1")

    const keys = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"]
    const further = ["Shift+ArrowLeft", "Shift+ArrowRight", "Shift+ArrowUp", "Shift+ArrowDown"]
    for (const key of [...keys, ...further]) {
      const before = await image.evaluate((element) => element.style.transform)
      await page.keyboard.press(key)
      await expect
        .poll(() => image.evaluate((element) => element.style.transform), { message: key })
        .not.toBe(before)
    }

    const zoom = Number(await slider.inputValue())
    await page.keyboard.press("-")
    await expect.poll(async () => Number(await slider.inputValue())).toBeLessThan(zoom)
    await page.keyboard.press("0")
    await expect(slider).toHaveValue("1")
  })

  test("a pointer drag moves the photo, and the wheel zooms it @LCUI-134-wheel", async ({
    page,
  }) => {
    await input(page).setInputFiles(await photo(page))
    const image = dialog(page).locator("[data-slot=avatar-upload-image]")
    await expect(stage(page)).toBeFocused()
    await page.keyboard.press("+")
    const before = await image.evaluate((element) => element.style.transform)

    const box = await stage(page).boundingBox()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2, { steps: 4 })
    await page.mouse.up()
    expect(await image.evaluate((element) => element.style.transform)).not.toBe(before)

    const slider = dialog(page).getByRole("slider", { name: "Zoom" })
    const zoom = Number(await slider.inputValue())
    await page.mouse.wheel(0, -300)
    await expect.poll(async () => Number(await slider.inputValue())).toBeGreaterThan(zoom)
    // The wheel listener can cancel the page's own scroll: it is not passive.
    expect(
      await stage(page).evaluate((element) => {
        const wheel = new WheelEvent("wheel", { deltaY: 10, bubbles: true, cancelable: true })
        element.dispatchEvent(wheel)
        return wheel.defaultPrevented
      }),
    ).toBe(true)
  })

  test("Escape and Cancel leave the input and the avatar as they were", async ({ page }) => {
    await input(page).setInputFiles(await photo(page))
    await expect(dialog(page)).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(dialog(page)).toBeHidden()
    expect(await input(page).evaluate((element) => element.files.length)).toBe(0)
    await expect(upload(page)).toHaveAttribute("data-state", "empty")

    await input(page).setInputFiles(await photo(page))
    await dialog(page).getByRole("button", { name: "Use photo" }).click()
    await expect(dialog(page)).toBeHidden()
    await input(page).setInputFiles(await photo(page))
    await dialog(page).getByRole("button", { name: "Cancel" }).click()
    await expect(dialog(page)).toBeHidden()
    // The crop made before stays in the input.
    expect((await uploaded(page)).width).toBe(512)
  })

  test.describe("form reset", () => {
    const wrap = (page, example) =>
      upload(page, example).evaluate((node) => {
        const form = document.createElement("form")
        node.before(form)
        form.append(node)
      })
    const reset = (page, example) => input(page, example).evaluate((field) => field.form.reset())

    test("restores the saved photo and Cancel never brings a discarded file back @LCUI-130-cancel", async ({
      page,
    }) => {
      await wrap(page, 1)
      const preview = upload(page, 1).locator("[data-slot=avatar-image]")
      const original = await preview.getAttribute("src")
      await input(page, 1).setInputFiles(await photo(page))
      await dialog(page, 1).getByRole("button", { name: "Use photo" }).click()
      await expect(dialog(page, 1)).toBeHidden()
      await input(page, 1).evaluate((field) => {
        field.form.addEventListener("reset", (event) => event.preventDefault(), { once: true })
        field.form.reset()
      })
      await expect(preview).toHaveAttribute("src", /^blob:/)
      expect((await uploaded(page, 1)).width).toBe(512)

      await reset(page, 1)
      await expect(preview).toHaveAttribute("src", original)
      await input(page, 1).setInputFiles(await photo(page))
      await dialog(page, 1).getByRole("button", { name: "Cancel" }).click()
      await expect(dialog(page, 1)).toBeHidden()
      expect(await uploaded(page, 1)).toBeNull()
    })

    test("a decode finishing after reset cannot open the crop @LCUI-130-decode", async ({
      page,
    }) => {
      await wrap(page, 0)
      await input(page).setInputFiles(await photo(page))
      await dialog(page).getByRole("button", { name: "Use photo" }).click()
      await expect(dialog(page)).toBeHidden()
      await page.evaluate(() => {
        const decode = HTMLImageElement.prototype.decode
        HTMLImageElement.prototype.decode = async function () {
          await decode.call(this)
          await new Promise((resolve) => {
            window.finishDecode = resolve
          })
        }
      })
      await input(page).setInputFiles(await photo(page))
      await page.waitForFunction(() => window.finishDecode)
      await reset(page, 0)
      await expect(upload(page)).toHaveAttribute("data-state", "empty")
      await expect(upload(page).locator("[data-slot=avatar-image]")).toHaveCount(0)
      await page.evaluate(() => window.finishDecode())
      await expect(dialog(page)).toBeHidden()
      expect(await uploaded(page)).toBeNull()
    })

    test("a crop encoding at reset cannot replace a new pick @LCUI-130-encode", async ({
      page,
    }) => {
      await wrap(page, 1)
      await input(page, 1).setInputFiles(await photo(page))
      await page.evaluate(() => {
        HTMLCanvasElement.prototype.toBlob = (done) => {
          window.finishEncode = () => done(new Blob(["old crop"], { type: "image/webp" }))
        }
      })
      await dialog(page, 1).getByRole("button", { name: "Use photo" }).click()
      await page.waitForFunction(() => window.finishEncode)
      await reset(page, 1)
      await expect(dialog(page, 1)).toBeHidden()
      await input(page, 1).setInputFiles({ ...(await photo(page)), name: "new.png" })
      await expect(dialog(page, 1)).toBeVisible()
      await page.evaluate(() => window.finishEncode())
      await expect(dialog(page, 1)).toBeVisible()
      expect(await input(page, 1).evaluate((field) => field.files[0]?.name)).toBe("new.png")
    })
  })

  test("replacing the picker discards a photo still decoding @LCUI-149-avatar", async ({
    page,
  }) => {
    await page.evaluate(() => {
      const decode = HTMLImageElement.prototype.decode
      HTMLImageElement.prototype.decode = async function () {
        HTMLImageElement.prototype.decode = decode
        await decode.call(this)
        await new Promise((resolve) => {
          window.finishDecode = resolve
        })
      }
    })
    await input(page).setInputFiles(await photo(page))
    await page.waitForFunction(() => window.finishDecode)
    await input(page).evaluate((field) => {
      const fresh = field.cloneNode()
      fresh.value = ""
      field.replaceWith(fresh)
    })
    await page.evaluate(() => window.finishDecode())
    expect(await dialog(page).isVisible()).toBe(false)
    expect(await uploaded(page)).toBeNull()
    await input(page).setInputFiles({ ...(await photo(page)), name: "new.png" })
    await dialog(page).getByRole("button", { name: "Use photo" }).click()
    await expect(dialog(page)).toBeHidden()
    expect((await uploaded(page)).name).toMatch(/^new\./)
  })

  test("a photo dropped on the control opens the crop", async ({ page }) => {
    const file = await photo(page)
    await upload(page).evaluate(
      (element, { base64, name, type }) => {
        const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))
        const transfer = new DataTransfer()
        transfer.items.add(new File([bytes], name, { type }))
        element.dispatchEvent(
          new DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: transfer }),
        )
        element.dispatchEvent(
          new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: transfer }),
        )
      },
      { base64: file.buffer.toString("base64"), name: file.name, type: file.mimeType },
    )
    await expect(dialog(page)).toBeVisible()
    await dialog(page).getByRole("button", { name: "Use photo" }).click()
    await expect(dialog(page)).toBeHidden()
    expect((await uploaded(page)).width).toBe(512)
  })

  test("a file the browser can't draw goes up as picked, and says so", async ({ page }) => {
    await input(page).setInputFiles({
      name: "scan.heic",
      mimeType: "image/heic",
      buffer: Buffer.from("not an image"),
    })
    await expect(upload(page).getByRole("status")).toHaveText(/can't be previewed/)
    await expect(dialog(page)).toBeHidden()
    expect(await input(page).evaluate((element) => element.files[0]?.name)).toBe("scan.heic")
  })

  test("Remove photo hides the photo while checked and goes with the form", async ({ page }) => {
    const remove = upload(page, 1).getByRole("checkbox", { name: "Remove photo" })
    const button = upload(page, 1).locator("[data-slot=avatar-upload-remove]")
    const image = upload(page, 1).locator("[data-slot=avatar] [data-slot=avatar-image]")
    await expect(image).toBeVisible()
    await button.click()
    await expect(remove).toBeChecked()
    await expect(image).toBeHidden()
    await expect(upload(page, 1).locator("[data-slot=avatar-initials]")).toBeVisible()
    await button.click()
    await expect(remove).not.toBeChecked()
    await expect(image).toBeVisible()
  })

  test("the form hears the pick only once the crop is in the input", async ({ page }) => {
    await page.evaluate(() => {
      window.heard = []
      for (const type of ["input", "change"])
        document.addEventListener(type, ({ target }) => {
          if (target.type === "file") window.heard.push(type)
        })
    })
    await input(page).setInputFiles(await photo(page))
    await expect(dialog(page)).toBeVisible()
    await dialog(page).getByRole("slider", { name: "Zoom" }).fill("2")
    await page.keyboard.press("Escape")
    await expect(dialog(page)).toBeHidden()
    expect(await page.evaluate(() => window.heard)).toEqual([])

    await input(page).setInputFiles(await photo(page))
    await dialog(page).getByRole("button", { name: "Zoom in" }).click()
    await dialog(page).getByRole("button", { name: "Use photo" }).click()
    await expect(dialog(page)).toBeHidden()
    expect(await page.evaluate(() => window.heard)).toEqual(["input", "change"])
    // Zoomed in once, the crop is 600 / 1.1 photo pixels.
    expect((await uploaded(page)).width).toBe(512)
  })

  test("the camera badge opens a menu that changes the photo, and removes it after asking", async ({
    page,
  }) => {
    const badge = upload(page, 2).getByRole("button", { name: "Profile photo" })
    await badge.click()
    const menu = page.getByRole("menu", { name: "Profile photo" })
    await expect(menu).toBeVisible()
    const chooser = page.waitForEvent("filechooser")
    await menu.getByRole("menuitem", { name: "Change photo" }).click()
    await chooser

    await badge.click()
    await menu.getByRole("menuitem", { name: "Remove photo" }).click()
    const confirm = page.getByRole("alertdialog")
    await expect(confirm).toContainText("Remove your photo?")
    await confirm.getByRole("button", { name: "Remove photo" }).click()

    const remove = upload(page, 2).locator("input[type=checkbox]")
    await expect(remove).toBeChecked()
    await expect(upload(page, 2)).toHaveAttribute("data-state", "empty")
    await expect(upload(page, 2).locator("[data-slot=avatar-image]")).toBeHidden()
    await expect(badge).toBeHidden()
    // The label badge takes the menu's place, and focus goes to the input it names.
    await expect(upload(page, 2).locator("label[data-slot=avatar-upload-icon]")).toBeVisible()
    await expect(input(page, 2)).toBeFocused()

    // A new photo through the label badge brings the menu back, and focus with it.
    await page.evaluate(() => {
      window.changes = []
      document.addEventListener("lc-avatar-upload:change", ({ detail }) =>
        window.changes.push(detail.file?.name ?? null),
      )
    })
    await input(page, 2).setInputFiles(await photo(page))
    await dialog(page, 2).getByRole("button", { name: "Use photo" }).click()
    await expect(dialog(page, 2)).toBeHidden()
    // The chosen photo is announced with its file.
    expect(await page.evaluate(() => window.changes.length)).toBe(1)
    expect(await page.evaluate(() => window.changes[0])).not.toBeNull()
    await expect(remove).not.toBeChecked()
    await expect(upload(page, 2)).toHaveAttribute("data-state", "photo")
    await expect(badge).toBeFocused()
  })

  test("the chosen swatch colour fills the avatar (the keys that walk the group are swatches.spec.js's)", async ({
    page,
  }) => {
    const avatar = upload(page, 3).locator("[data-slot=avatar]")
    await avatar.click()
    const group = page.getByRole("radiogroup", { name: "Avatar colour" })
    await expect(group.getByRole("radio")).toHaveCount(6)
    await expect(group.getByRole("radio", { name: "Navy" })).toBeChecked()

    await group.getByRole("radio", { name: "Navy" }).focus()
    await page.keyboard.press("ArrowRight")
    await expect(group.getByRole("radio", { name: "Olive" })).toBeChecked()
    await expect(group.getByRole("radio", { name: "Olive" })).toBeFocused()
    await expect(avatar).toHaveCSS("background-color", "rgb(110, 122, 79)")
    // The chosen swatch is ringed; the focused one by the keyboard shows the primary ring.
    await expect(group.locator(".lc-swatch:has(:checked)")).toHaveCSS("outline-style", "solid")
    await page.keyboard.press("ArrowLeft")
    await expect(group.getByRole("radio", { name: "Navy" })).toBeChecked()
    await expect(avatar).toHaveCSS("background-color", "rgb(31, 58, 95)")
  })

  test("without a photo the swatches colour the avatar and the initials follow the name", async ({
    page,
  }) => {
    const avatar = upload(page, 3).locator("[data-slot=avatar]")
    await avatar.click()
    // The colours open under the avatar, which finishes placing them as they appear: a press before
    // that lands where they were.
    await expect(page.getByRole("radiogroup", { name: "Avatar colour" })).toBeVisible()
    await settled(page)
    await page.getByTitle("Teal").click()
    await expect(page.getByRole("radio", { name: "Teal" })).toBeChecked()
    await expect(avatar).toHaveCSS("background-color", "rgb(79, 127, 120)")
    await page.getByTitle("Sand").click()
    await expect(avatar).toHaveCSS("color", "rgb(59, 42, 26)")
    await page.keyboard.press("Escape")

    const name = page.locator("#example-3").getByLabel("Name")
    await name.fill("zoe park")
    await expect(avatar.locator("[data-slot=avatar-initials]")).toHaveText("ZO")
    await expect(avatar).toHaveAccessibleName("ZO, avatar colour")
    await name.fill("さくら")
    await expect(avatar.locator("[data-slot=avatar-initials]")).toHaveText("さ")
    await name.fill("Élodie")
    await expect(avatar.locator("[data-slot=avatar-initials]")).toHaveText("ÉL")
    await name.fill("a b")
    await expect(avatar.locator("[data-slot=avatar-initials]")).toHaveText("A")
    await name.fill("春子")
    await expect(avatar.locator("[data-slot=avatar-initials]")).toHaveText("春")
    // A blank name brings back the initials the avatar was rendered with.
    await name.fill("")
    await expect(avatar.locator("[data-slot=avatar-initials]")).toHaveText("AR")
    await expect(avatar).toHaveAccessibleName("AR, avatar colour")

    // An app with its own rule sets detail.initials.
    await page.evaluate(() =>
      document.addEventListener("lc-avatar-upload:initials", ({ detail }) => {
        detail.initials = detail.name.slice(0, 2).toUpperCase()
      }),
    )
    await name.fill("zoe park")
    await expect(avatar.locator("[data-slot=avatar-initials]")).toHaveText("ZO")

    // A photo covers the colour.
    await input(page, 3).setInputFiles(await photo(page))
    await dialog(page, 3).getByRole("button", { name: "Use photo" }).click()
    await expect(avatar.locator("[data-slot=avatar-image]")).toHaveAttribute("src", /^blob:/)
  })

  test("a caller's trigger picks, and the photo turns and straightens", async ({ page }) => {
    const chooser = page.waitForEvent("filechooser")
    await upload(page, 4).getByRole("button", { name: "Change photo" }).click()
    await (await chooser).setFiles(await photo(page))
    await expect(stage(page, 4)).toBeFocused()

    // A quarter turn clockwise puts the photo's red left half at the top.
    await dialog(page, 4).getByRole("button", { name: "Rotate right" }).click()
    await dialog(page, 4).getByRole("button", { name: "Use photo" }).click()
    await expect(dialog(page, 4)).toBeHidden()
    let file = await uploaded(page, 4)
    expect([file.width, file.top, file.bottom]).toEqual([512, "red", "blue"])

    // Straightened, the square still lies wholly inside the photo.
    await input(page, 4).setInputFiles(await photo(page))
    const image = dialog(page, 4).locator("[data-slot=avatar-upload-image]")
    await dialog(page, 4).getByRole("slider", { name: "Straighten" }).fill("12")
    await expect(image).toHaveAttribute("style", /rotate\(12deg\)/)
    await dialog(page, 4).getByRole("button", { name: "Rotate left" }).click()
    await expect(image).toHaveAttribute("style", /rotate\(282deg\)/)
    await dialog(page, 4).getByRole("button", { name: "Use photo" }).click()
    await expect(dialog(page, 4)).toBeHidden()
    file = await uploaded(page, 4)
    expect(file.corners).not.toContain("clear")
    // Turned left, the photo's blue right half is at the top.
    expect([file.top, file.bottom]).toEqual(["blue", "red"])

    // 0 shows the whole photo upright again.
    await input(page, 4).setInputFiles(await photo(page))
    await dialog(page, 4).getByRole("button", { name: "Rotate right" }).click()
    await stage(page, 4).focus()
    await page.keyboard.press("0")
    await expect(image).not.toHaveAttribute("style", /rotate/)
    await expect(dialog(page, 4).getByRole("slider", { name: "Straighten" })).toHaveValue("0")
  })
})
