/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
// What the forms and files family takes as plain props in place of Rails' request, form builder and token.
import { describe, expect, test } from "bun:test"
import {
  h,
  LcAlert,
  LcField,
  LcFormWith,
  LcReorder,
  LcTable,
  LcTagInput,
  queryOf,
} from "./index.ts"

describe("LcTable", () => {
  test("a sort link reads the request's path and query, and drops the page", () => {
    const html = (
      <LcTable
        label="Members"
        host={{
          path: "/members",
          query: { sort: "name", direction: "asc", page: "3", q: "ada" },
        }}
      >
        <LcTable.Sort label="Name" key="name" />
        <LcTable.Sort label="Joined" key="joined" first="desc" />
      </LcTable>
    ).toString()
    expect(html).toContain('href="/members?direction=desc&amp;q=ada&amp;sort=name"')
    expect(html).toContain('aria-sort="ascending"')
    expect(html).toContain('href="/members?direction=desc&amp;q=ada&amp;sort=joined"')
  })
})

describe("LcTable sort links", () => {
  const sort = (query: Record<string, string | string[]>, props: Record<string, unknown> = {}) =>
    (
      <LcTable label="M" host={{ path: "/m", query }}>
        <LcTable.Sort label="Name" key="name" {...props} />
        <LcTable.Sort label="Role" key="role" />
      </LcTable>
    ).toString()

  test("the sorted column's direction follows the request, the next click reverses it", () => {
    const html = sort({ sort: "name", direction: "desc" })
    expect(html).toContain('aria-sort="descending"')
    expect(html).toContain('href="/m?direction=asc&amp;sort=name"')
    expect(html).toContain("M8 2a.75.75 0 0 1 .75.75v8.69")
    expect(sort({ sort: "name", direction: ["desc", "desc", "asc"] })).toContain(
      'aria-sort="ascending"',
    )
    expect(sort({ sort: "name", direction: "sideways" })).toContain('aria-sort="ascending"')
    const repeated = sort({ sort: ["name", "name", "role"] }, { first: "desc" })
    expect(repeated).toContain('href="/m?direction=desc&amp;sort=name"')
    expect(repeated).toContain('aria-sort="ascending"><a href="/m?direction=desc&amp;sort=role"')
    expect(repeated.match(/aria-sort="ascending"/g)?.length).toBe(1)
  })

  test("another sorted column leaves this one unsorted, and so does default: while one is named", () => {
    const html = sort({ sort: "role", direction: "asc" }, { default: "asc" })
    expect(html).not.toContain('aria-sort="ascending"><a href="/m?direction=asc&amp;sort=name"')
    expect(html.match(/aria-sort/g)?.length).toBe(1)
    expect(sort({}, { default: "desc" })).toContain('aria-sort="descending"')
    expect(sort({})).not.toContain("aria-sort")
  })

  test("a direction: pins both the link and the mark", () => {
    const html = sort({ sort: "name", direction: "desc" }, { direction: "asc" })
    expect(html).toContain('aria-sort="ascending"')
    expect(html).toContain('href="/m?direction=asc&amp;sort=name"')
  })

  test("the query is written sorted by name, spaces as plus, and a blank label is refused", () => {
    const html = sort({ z: "1", b: "a b", a: "2" })
    expect(html).toContain("a=2&amp;b=a+b&amp;direction=asc&amp;sort=name&amp;z=1")
    expect(() => (
      <LcTable label="M">
        <LcTable.Sort label="" key="n" />
      </LcTable>
    )).toThrow("label must not be blank")
  })

  test("a table with row selection needs a label or an id, and Actions needs buttons", () => {
    expect(() => (
      <LcTable scroll={false} aria-label="x">
        <LcTable.SelectAll />
      </LcTable>
    )).toThrow("a table with row selection needs label or id")
    expect(() => (
      <LcTable label="M" selectName="ids[]">
        <LcTable.SelectAll matching={-1} />
      </LcTable>
    )).toThrow("matching is a count of rows, 0 or more")
    expect(() => (
      <LcTable label="M">
        <LcTable.Actions url="/x" />
      </LcTable>
    )).toThrow("Actions needs the submit buttons as children")
  })
})

describe("a query with a repeated name", () => {
  test("queryOf keeps every value, in order, and a sort link writes each back", () => {
    const query = queryOf(new URLSearchParams("tag=a&tag=b&q=ada&sort=name"))
    expect(query).toEqual({ tag: ["a", "b"], q: "ada", sort: "name" })
    const html = (
      <LcTable label="Members" host={{ path: "/m", query }}>
        <LcTable.Sort label="Name" key="name" />
      </LcTable>
    ).toString()
    expect(html).toContain('href="/m?direction=desc&amp;q=ada&amp;sort=name&amp;tag=a&amp;tag=b"')
  })
})

describe("LcAlert", () => {
  test("text, an element and text again stay in the order they are written, with parts where they stand", () => {
    const html = (
      <LcAlert>
        First
        <a href="/x">Docs</a>
        Last
        <LcAlert.Actions>Undo</LcAlert.Actions>
      </LcAlert>
    ).toString()
    const at = ["First", "<a href", "Last", "Undo"].map((part) => html.indexOf(part))
    expect(at.every((index) => index >= 0)).toBe(true)
    expect(at).toEqual([...at].sort((a, b) => a - b))
  })
})

describe("LcFormWith", () => {
  test("a failed save keeps the tracked form dirty without exposing modelErrors", () => {
    const html = <LcFormWith url="/a" warnUnsaved modelErrors hx-post="/a" />
    expect(html.toString()).toContain("data-lc-dirty")
    expect(html.toString()).toContain('hx-post="/a"')
    expect(html.toString()).not.toMatch(/model-?errors/i)
    expect((<LcFormWith url="/a" modelErrors />).toString()).not.toContain("data-lc-dirty")
  })

  test("the token and the verb are the host's to give", () => {
    const html = (
      <LcFormWith url="/a" method="delete" authenticityToken="tok" multipart>
        x
      </LcFormWith>
    ).toString()
    expect(html).toContain('enctype="multipart/form-data"')
    expect(html).toContain('<input type="hidden" name="_method" value="delete">')
    expect(html).toContain('name="authenticity_token" value="tok"')
  })
})

describe("LcReorder", () => {
  test("formAttributes may carry the token", () => {
    const html = (
      <LcReorder
        id="r"
        label="R"
        name="ids[]"
        url="/order"
        formAttributes={{ authenticityToken: "tok" }}
      >
        <LcReorder.Item title="A" value={1} />
      </LcReorder>
    ).toString()
    expect(html).toContain('name="authenticity_token" value="tok"')
  })
})

describe("LcTagInput", () => {
  test("inside a field it is named by the field's label", () => {
    const html = (
      <LcField label="Tags" id="tags">
        {(control) => <LcTagInput name="place[tags]" {...control} />}
      </LcField>
    ).toString()
    expect(html).toContain('aria-labelledby="tags-label"')
  })
})
