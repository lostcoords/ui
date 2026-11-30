import { expect, test, visit } from "./support.js"

test.describe("a toggle button", () => {
  test("Toggle buttons expose pressed state", async ({ page }) => {
    await visit(page, "components/toggle")
    const pill = page.getByRole("button", { name: "Writing", exact: true }).first()
    await pill.click()
    await expect(pill).toHaveAttribute("aria-pressed", "true")
  })
})
