import { expect, test, visit } from "./support.js"

// This host loads the default kit entry without the docs site's document styles.
test("app headings and table values keep their styles alongside kit controls and prose", async ({
  page,
}) => {
  await visit(page, "badge")
  await page.addStyleTag({
    content:
      "@layer components { .connect { color: rebeccapurple; border-radius: 6px; padding-inline: 12px; } }",
  })
  await page.locator("main").evaluate((main) => {
    main.innerHTML = `
      <section style="color: rgb(30, 60, 90); line-height: 32px">
        <h2>Connections</h2>
        <table><tbody><tr><td><code>8080</code></td></tr></tbody></table>
        <button class="lc-button lc-button--ghost connect">Connect</button>
        <article class="lc-prose"><p>Choose a <code>port</code>.</p></article>
      </section>`
  })
  const value = page.locator("td code")
  await expect(value).toHaveCSS("background-color", "rgba(0, 0, 0, 0)")
  await expect(value).toHaveCSS("padding-inline-start", "0px")
  await expect(page.locator("main h2")).toHaveCSS("color", "rgb(30, 60, 90)")
  await expect(page.locator("main h2")).toHaveCSS("line-height", "32px")
  await expect(page.locator("article code")).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)")
  await page.keyboard.press("Tab")
  const button = page.getByRole("button", { name: "Connect" })
  await expect(button).toBeFocused()
  await expect(button).toHaveCSS("border-radius", "6px")
  await expect(button).toHaveCSS("padding-inline-start", "12px")
  await expect(button).toHaveCSS("outline-style", "solid")
  await expect(button).toHaveCSS("color", "rgb(102, 51, 153)")
  await button.evaluate((el) => el.setAttribute("data-lc-pending", ""))
  await expect(button).toHaveCSS("color", "rgba(0, 0, 0, 0)")
  expect(await button.evaluate((el) => getComputedStyle(el, "::after").content)).toBe('""')
  await button.evaluate((el) => el.removeAttribute("data-lc-pending"))
  await expect(button).toHaveCSS("color", "rgb(102, 51, 153)")
  await expect(button).toBeFocused()
})

test("an app-owned slot keeps its native dialog surface and keyboard outline", async ({ page }) => {
  await visit(page, "badge")
  await page.locator("main").evaluate((main) => {
    main.innerHTML = '<button>Show</button><dialog data-slot="app-dialog">No results</dialog>'
    main.querySelector("button").onclick = () => main.querySelector("dialog").showModal()
  })
  await page.getByRole("button", { name: "Show" }).press("Enter")
  const dialog = page.getByRole("dialog")
  await expect(dialog).toBeFocused()
  await expect(dialog).not.toHaveCSS("outline-style", "none")
  await expect(dialog).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)")
})
