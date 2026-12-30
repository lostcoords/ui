import { readFileSync } from "node:fs"
import { expect, setMotion, settled, test, visit } from "./support.js"

const sidebar = "[data-example-preview] .lc-sidebar"
const panelSlot = "[data-slot=sidebar-panel]"
const workspaceSlot = "[data-slot=sidebar-workspace]"
const toggle = "[data-lc-sidebar-toggle]"
const phone = { width: 320, height: 568 }
const desktop = { width: 1280, height: 800 }
const width = async (element) => (await element.boundingBox()).width

async function example(page, viewport = desktop) {
  await page.setViewportSize(viewport)
  await visit(page, "components/sidebar")
  const root = page.locator(sidebar)
  const panel = root.locator(`:scope > ${panelSlot}`)
  const workspace = root.locator(workspaceSlot)
  const drawer = root.locator("dialog")
  return {
    root,
    panel,
    workspace,
    drawer,
    close: panel.locator(toggle),
    open: workspace.locator(toggle),
  }
}

test("collapsing gives the workspace the room and keyboard focus", async ({ page }) => {
  const { panel, workspace, close, open } = await example(page)
  await expect(panel).toBeVisible()
  await expect(open).toBeHidden()
  await expect(close).toHaveAttribute("aria-expanded", "true")
  const initial = await width(workspace)

  await close.press("Enter")
  await expect(panel).toHaveAttribute("inert")
  await expect(open).toBeFocused()
  await expect(open).toHaveAttribute("aria-expanded", "false")
  await expect(open).toHaveAttribute("aria-controls", await panel.getAttribute("id"))
  await settled(page, sidebar)
  expect(await width(workspace)).toBeGreaterThan(initial)

  await page.keyboard.press("Space")
  await expect(close).toBeFocused()
  await expect(close).toHaveAttribute("aria-expanded", "true")
  await expect(panel).not.toHaveAttribute("inert")
  await expect(open).toBeHidden()
  await settled(page, sidebar)
  expect(await width(workspace)).toBeCloseTo(initial, 0)

  // The workspace can contain only text and the now-hidden reopen button.
  await workspace.focus()
  await page.keyboard.press("End")
  await expect.poll(() => workspace.evaluate((el) => el.scrollTop)).toBeGreaterThan(0)
})

test("at 320px the workspace opens its drawer and Escape returns focus", async ({ page }) => {
  const { panel, drawer, open } = await example(page, phone)
  await expect(panel).toHaveCount(0)
  await expect(open).toHaveAttribute("aria-expanded", "false")
  await expect(open).toHaveAttribute("aria-controls", await drawer.getAttribute("id"))
  await open.press("Enter")
  await expect(open).toHaveAttribute("aria-expanded", "true")
  const navigation = drawer.locator(panelSlot)
  await expect(navigation).toBeVisible()
  await expect(navigation.locator(toggle)).toHaveAttribute("aria-expanded", "true")
  await settled(page)
  await expect(navigation).toBeInViewport({ ratio: 0.99 })
  expect(await navigation.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)

  await page.keyboard.press("Escape")
  await expect(drawer).toBeHidden()
  await expect(open).toBeFocused()
  await expect(open).toHaveAttribute("aria-expanded", "false")
})

test("a reduced-motion drawer keeps the queue offset when closed by its button", async ({
  page,
}) => {
  const { drawer, open } = await example(page, phone)
  await setMotion(page, "device")
  await open.press("Enter")
  const panel = drawer.locator(panelSlot)
  await expect(panel).toBeVisible()
  const close = panel.locator(toggle)
  await close.focus()
  const top = await panel.evaluate((el) => {
    el.scrollTop = 160
    return el.scrollTop
  })
  expect(top).toBeGreaterThan(0)
  await close.press("Space")
  await expect(open).toBeFocused()
  await open.press("Enter")
  await expect(drawer).toBeVisible()
  await expect.poll(() => panel.evaluate((el) => el.scrollTop)).toBe(top)
  expect(
    await drawer.evaluate(
      (el) => el.getAnimations().filter((a) => a.playState === "running").length,
    ),
  ).toBe(0)
})

test("choosing a queue item reveals its note on a phone", async ({ page }) => {
  const { drawer, workspace, open } = await example(page, phone)
  await open.click()
  await drawer.getByRole("link", { name: "Members" }).click()
  await expect(drawer).toBeHidden()
  const note = workspace.locator("section:target")
  await expect(note).toContainText("Members")
  await expect(note).toBeInViewport()
  await open.click()
  await expect(drawer.getByRole("link", { name: "Members" })).toHaveAttribute(
    "aria-current",
    "page",
  )
})

test("drawer false keeps both sides inline at phone width", async ({ page }) => {
  const { root, panel, close, open } = await example(page, phone)
  const fixture = readFileSync(
    new URL("../../spec/cases/expected/sidebar.desktop-only.html", import.meta.url),
    "utf8",
  )
  await root.evaluate((el, html) => {
    el.outerHTML = html
  }, fixture)
  await expect(panel).toBeVisible()
  await expect(close).toHaveAttribute("aria-controls", "catalogue-panel")
  await close.press("Enter")
  await expect(open).toBeFocused()
  await open.press("Enter")
  await expect(close).toBeFocused()
})

test("the selected row and scroll survive a resize with the drawer open", async ({ page }) => {
  const { panel, drawer, open } = await example(page)
  const next = panel.getByRole("link").nth(1)
  await next.click()
  await expect(next).toHaveAttribute("aria-current", "page")
  await settled(page, sidebar)
  const top = await panel.evaluate((element) => {
    element.scrollTop = 64
    return element.scrollTop
  })
  expect(top).toBeGreaterThan(0)
  const original = await next.evaluateHandle(
    (row, slot) => ({ row, panel: row.closest(slot) }),
    panelSlot,
  )
  const checkNavigation = async (container) => {
    await expect.poll(() => container.evaluate((el) => el.scrollTop)).toBe(top)
    const same = await container.evaluate(
      (el, { panel, row }) => ({
        panel: el === panel,
        selected: el.querySelector("a[aria-current=page]") === row,
      }),
      original,
    )
    expect(same).toEqual({ panel: true, selected: true })
  }

  try {
    await page.setViewportSize({ width: 767, height: phone.height })
    await expect(panel).toHaveCount(0)
    await expect(open).toHaveAttribute("aria-expanded", "false")
    await expect(drawer.locator(panelSlot)).toHaveCount(1)
    await expect(drawer).toBeHidden()
    await open.click()
    await expect(drawer).toBeVisible()
    await settled(page)
    await checkNavigation(drawer.locator(panelSlot))

    await page.setViewportSize({ width: 768, height: phone.height })
    await expect(drawer).toBeHidden()
    await expect(panel).toBeVisible()
    await expect(open).toBeHidden()
    await expect(panel.locator(toggle)).toBeFocused()
    await checkNavigation(panel)
  } finally {
    await original.dispose()
  }
})

test("opening the drawer preserves a collapsed desktop panel", async ({ page }) => {
  const { panel, drawer, open, close } = await example(page)
  await close.click()
  await expect(panel).toHaveAttribute("inert")
  await page.setViewportSize(phone)
  await expect(panel).toHaveCount(0)
  await open.click()
  await expect(drawer).toBeVisible()
  await expect(drawer.locator(panelSlot)).not.toHaveAttribute("inert")
  await page.setViewportSize(desktop)
  await expect(drawer).toBeHidden()
  await expect(panel).toHaveAttribute("inert")
  await expect(open).toHaveAttribute("aria-expanded", "false")
})

for (const motion of ["system", "device"]) {
  test(`a quick reversal restores the sidebar (${motion} motion)`, async ({ page }) => {
    const { root, workspace, close, open } = await example(page)
    await setMotion(page, motion)
    // Read both widths in one task so the second press can interrupt a running transition.
    const { initial, collapsed, reopened } = await root.evaluate(
      (el, { panelSlot, workspaceSlot, toggle }) => {
        const work = el.querySelector(workspaceSlot)
        const initial = work.getBoundingClientRect().width
        el.querySelector(panelSlot).querySelector(toggle).click()
        const collapsed = work.getBoundingClientRect().width
        work.querySelector(toggle).click()
        return { initial, collapsed, reopened: work.getBoundingClientRect().width }
      },
      { panelSlot, workspaceSlot, toggle },
    )
    if (motion === "device") {
      expect(collapsed).toBeGreaterThan(initial)
      expect(reopened).toBeCloseTo(initial, 0)
    } else {
      expect(collapsed).toBeCloseTo(initial, 0)
    }
    await settled(page, sidebar)
    await expect(close).toBeFocused()
    await expect(open).toBeHidden()
    expect(await width(workspace)).toBeCloseTo(initial, 0)
  })
}
