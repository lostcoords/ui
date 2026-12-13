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
