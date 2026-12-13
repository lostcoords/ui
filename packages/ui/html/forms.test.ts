// What the forms and files family takes as plain arguments in place of Rails' request, form builder and token.
import { describe, expect, test } from "bun:test"
import { lcField, lcFormWith, lcReorder, lcTable, lcTagInput } from "./index.ts"

const headers = (builder: { sort: (props: Record<string, unknown>) => unknown }) => [
  builder.sort({ label: "Name", key: "name" }),
  builder.sort({ label: "Joined", key: "joined", first: "desc" }),
]

describe("lcTable", () => {
  test("a sort link reads the request's path and query, and drops the page", () => {
    const html = lcTable({ label: "Members" }, (table) => headers(table) as never, {
      path: "/members",
      query: { sort: "name", direction: "asc", page: "3", q: "ada" },
    }).toString()
    expect(html).toContain('href="/members?direction=desc&amp;q=ada&amp;sort=name"')
    expect(html).toContain('aria-sort="ascending"')
    expect(html).toContain('href="/members?direction=desc&amp;q=ada&amp;sort=joined"')
  })
})

describe("lcFormWith", () => {
  test("the token and the verb are the host's to give", () => {
    const html = lcFormWith(
      { url: "/a", method: "delete", authenticity_token: "tok", multipart: true },
      "x",
    ).toString()
    expect(html).toContain('enctype="multipart/form-data"')
    expect(html).toContain('<input type="hidden" name="_method" value="delete">')
    expect(html).toContain('name="authenticity_token" value="tok"')
  })
})

describe("lcReorder", () => {
  test("form_attributes may carry the token", () => {
    const html = lcReorder(
      {
        id: "r",
        label: "R",
        name: "ids[]",
        url: "/order",
        form_attributes: { authenticity_token: "tok" },
      },
      (list) => list.item({ title: "A", value: 1 }) as never,
    ).toString()
    expect(html).toContain('name="authenticity_token" value="tok"')
  })
})

describe("lcTagInput", () => {
  test("inside a field it is named by the field's label", () => {
    const html = lcField({ label: "Tags", id: "tags" }, (control) =>
      lcTagInput({ name: "place[tags]", ...control }),
    ).toString()
    expect(html).toContain('aria-labelledby="tags-label"')
  })
})
