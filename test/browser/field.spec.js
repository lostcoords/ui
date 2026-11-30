import { expect, test, visit } from "./support.js"

test.describe("field spacing", () => {
  // The first example field, and a native fieldset built from its classes beside it.
  const measure = async (page) => {
    await visit(page, "components/field")
    return page.evaluate(() => {
      const field = document.querySelector("[data-example-preview] .lc-field")
      const label = field.querySelector("label")
      const fieldset = document.createElement("fieldset")
      fieldset.className = `${field.className} m-0 border-0 p-0`
      const legend = document.createElement("legend")
      legend.className = label.className
      legend.textContent = "Currency"
      const control = field.querySelector("input").cloneNode()
      control.removeAttribute("id")
      fieldset.append(legend, control)
      field.parentElement.append(fieldset)
      return {
        gap: getComputedStyle(field).rowGap,
        margins: [getComputedStyle(field).marginBottom, getComputedStyle(label).marginBottom],
        legendGap: control.getBoundingClientRect().top - legend.getBoundingClientRect().bottom,
      }
    })
  }

  test("Fields own internal gaps and leave sibling spacing to their parent", async ({ page }) => {
    const fields = await measure(page)
    expect([fields.gap, ...fields.margins].join()).toBe("8px,0px,0px")
  })

  test("Native fieldsets keep 8px between their legend and controls", async ({ page }) => {
    const fields = await measure(page)
    expect(fields.legendGap).toBe(8)
  })
})
