/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
// What the forms and files family takes as plain props in place of Rails' request, form builder and token.
import { describe, expect, test } from "bun:test"
import { h, LcField, LcFormWith, LcReorder, LcTable, LcTagInput } from "./index.ts"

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
