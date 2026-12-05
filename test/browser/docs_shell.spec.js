import { expect, test, visit } from "./support.js"

test.describe("docs shell", () => {
  const shell = (page) => page.locator("#example-0 [data-example-preview] [data-slot=docs-shell]")

  test("the contents column stacks what it holds under the toc", async ({ page }) => {
    await visit(page, "components/docs_shell")
    const contents = shell(page).locator("> [data-slot=docs-shell-contents]")
    const [toc, related] = await contents
      .locator("> *")
      .evaluateAll((children) => children.map((child) => child.getBoundingClientRect().toJSON()))
    await expect(contents.locator("> :nth-child(2)")).toContainText("Billing")
    await expect(contents.getByRole("link", { name: "Billing" })).toBeVisible()
    expect(related.top).toBeGreaterThan(toc.bottom)
    expect(related.left).toBe(toc.left)
  })

  test.describe("on a phone", () => {
    test.use({ viewport: { width: 390, height: 900 } })

    test("the navigation moves into a menu above the page", async ({ page }) => {
      await visit(page, "components/docs_shell")
      await expect(shell(page).locator("> [data-slot=docs-shell-sidebar]")).toBeHidden()
      await expect(shell(page).locator("> [data-slot=docs-shell-contents]")).toBeHidden()
      const menu = shell(page).locator("[data-slot=docs-shell-menu] details")
      await menu.locator("summary").click()
      await expect(menu.getByRole("link", { name: "Install" })).toBeVisible()
    })
  })
})
