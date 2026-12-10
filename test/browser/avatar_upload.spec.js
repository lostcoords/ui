import { expect, test, visit } from "./support.js"

// The "Pick, crop and preview" example (#example-0, no photo yet) and "A photo to change or remove"
// (#example-1, a photo and a remove checkbox).
const upload = (page, example = 0) => page.locator(`#example-${example} .lc-avatar-upload`)
const input = (page, example = 0) => upload(page, example).locator("input[type=file]")
const dialog = (page) => page.locator("#example-0 dialog")
const stage = (page) => dialog(page).getByRole("application", { name: "Photo position" })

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

// The file in the input: its name, type and size, and the colour of a few of its pixels.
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
      const [r, , b] = context.getImageData(Math.round(x), Math.round(y), 1, 1).data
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

  test("a pointer drag moves the photo, and the wheel zooms it", async ({ page }) => {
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
})
