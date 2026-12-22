import { expect, tab, test, visit } from "./support.js"

const read = (surface) =>
  surface.evaluate((node) => {
    const style = getComputedStyle(node)
    return {
      fill: style.backgroundColor,
      shadow: style.boxShadow,
      underline: getComputedStyle(node.querySelector(".lc-link--stretch")).textDecorationLine,
    }
  })

for (const kind of ["card", "list_group"]) {
  for (const treatment of ["quiet", "standard", "elevated"]) {
    test(`${kind} with ${treatment} feedback follows only its primary link`, async ({ page }) => {
      await visit(page, `components/${kind}`)
      const surface =
        kind === "card"
          ? page.locator(".lc-card--interactive:has(.lc-link--stretch)").first()
          : page.locator(".lc-list-row:has([href$='#laptop'])").first()
      await surface.evaluate((node, treatment) => {
        node.addEventListener("click", (event) => event.preventDefault())
        node.classList.add(`lc-feedback-${treatment}`)
        if (!node.querySelector("button")) {
          const action = document.createElement("button")
          action.type = "button"
          action.textContent = "Save"
          node.append(action)
        }
      }, treatment)

      const title = surface.locator(".lc-link--stretch")
      const action = surface.getByRole("button").first()
      await action.hover()
      const rest = await read(surface)
      await surface.hover({ position: { x: 16, y: 16 } })
      expect(await title.evaluate((link) => link.matches(":hover"))).toBe(true)
      const hover = await read(surface)
      expect(hover.underline).toBe(treatment === "quiet" ? "underline" : "none")
      expect(hover.fill === rest.fill).toBe(treatment === "quiet")
      expect(hover.shadow !== rest.shadow).toBe(treatment === "elevated")

      await page.mouse.down()
      expect((await read(surface)).fill).not.toBe(hover.fill)
      await page.mouse.up()
      await page.mouse.move(0, 0)
      await expect.poll(() => read(surface)).toEqual(rest)

      await action.focus()
      await tab(page, { shift: true })
      await expect(title).toBeFocused()
      await expect(surface).not.toHaveCSS("outline-style", "none")
      expect(await read(surface)).toEqual(hover)
      await tab(page)
      await expect(action).toBeFocused()
      await expect(surface).toHaveCSS("outline-style", "none")
      await expect.poll(() => read(surface)).toEqual(rest)
      await action.hover()
      await page.mouse.down()
      expect(await read(surface)).toEqual(rest)
      await page.mouse.up()
    })
  }
}
