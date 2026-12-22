import { assertScreenLayout } from "../../lib/lostcoords/ui/test/testing.mjs"
import { expect, test } from "./support.js"

test("a late label, nested scroll and a small touch control are diagnosed together", async ({
  page,
}) => {
  await page.setContent(`<main>
    <button style="width:50px;height:50px">OK</button>
    <div id="outer" style="overflow:auto;height:100px">
      <div id="inner" style="height:120px;overflow:auto"><p style="height:40px">Details</p></div>
    </div>
    <div id="label" style="overflow:hidden;white-space:nowrap;width:80px">Coffee</div>
  </main>`)
  await assertScreenLayout(page)
  await page.evaluate(() => {
    document.querySelector("#label").textContent = "Coffee and pastries"
    document.querySelector("p").style.height = "240px"
    document.querySelector("button").style.width = "20px"
  })
  await expect(assertScreenLayout(page, { touch: true })).rejects.toThrow(/button.*20×50/)
  await expect(assertScreenLayout(page)).rejects.toThrow(/#label.*clipped/)
  await expect(assertScreenLayout(page)).rejects.toThrow(/#inner.*nested.*#outer/)
  await page.locator("#inner").evaluate((node) => {
    node.tabIndex = 0
  })
  await assertScreenLayout(page, { scope: "#inner" })
  await expect(assertScreenLayout(page, { scope: ".absent" })).rejects.toThrow(/absent/)
})

test("page overflow names the wide element and ellipses are intentional", async ({ page }) => {
  await page.setContent(
    '<div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;width:40px">Example long text</div>',
  )
  await assertScreenLayout(page)
  await page
    .locator("body")
    .evaluate((node) =>
      node.insertAdjacentHTML("beforeend", '<div id="wide" style="width:150vw;height:50px"></div>'),
    )
  await expect(assertScreenLayout(page)).rejects.toThrow(/#wide/)
})

test("a clipped touch expansion cannot count toward the usable hit area", async ({ page }) => {
  await page.setContent(`<style>
    div {display:flex;gap:16px;overflow:hidden;width:max-content}
    button {width:32px;height:32px;position:relative}
    button::before {content:"";position:absolute;inset:-8px}
  </style><div><button>A</button><button>B</button></div>`)
  await expect(assertScreenLayout(page, { touch: true })).rejects.toThrow(/button.*38×32/)
  await page.locator("div").evaluate((node) => {
    node.style.padding = "6px"
  })
  await assertScreenLayout(page, { touch: true })
})
