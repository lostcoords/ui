# List group

Grouped rows of settings, with a heading and footnote.

Online: https://ui.lostcoords.com/components/list_group

## lc_list_section

Rails:

```ruby
lc_list_section(heading, footnote: nil, level: 2, **attributes, &block)
```

TypeScript:

`LcListSection`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcListSection heading footnote? level={2} {...attributes}>{children}</LcListSection>
```

- `footnote:` A note under the group
- `level:` (2, 1, 3, 4, 5, 6) The heading's level

## lc_list_group

Rails:

```ruby
lc_list_group(variant: :grouped, **attributes, &block)
```

TypeScript:

`LcListGroup`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcListGroup variant="grouped" {...attributes}>{children}</LcListGroup>
```

- `variant:` (:grouped, :plain) plain drops the rows' panels: rows on the surface around them, a hairline apart, for a list inside a popover, a dialog or a card

## lc_list_row

Rails:

```ruby
lc_list_row(title = nil, subtitle: nil, icon: nil, href: nil, link_attributes: {}, padding: :md, tone: :default, collapsible: false, open: false, as: :div, **attributes, &block)
```

TypeScript:

`LcListRow`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcListRow
  title
  subtitle?
  icon?
  href?
  linkAttributes={{}}
  padding="md"
  tone="default"
  collapsible={false}
  open={false}
  as="div"
  {...attributes}
>
  {children}
</LcListRow>
```

- `as:` The row's element otherwise, such as :label around a switch or :button for a row that is one action
- `collapsible:` Makes a titled row a disclosure: the row is its summary with a chevron that turns, and the block opens below it
- `href:` Makes it a link: with a title the title is the link and covers the row, so the block can hold controls of its own; without one the row is the <a>. For a linked row, add one class to the row. On hover or keyboard focus, lc-feedback-quiet underlines the title, lc-feedback-standard fills the surface and lc-feedback-elevated adds a shadow to the fill. All three deepen the fill on press and leave trailing actions independent.
- `icon:` A Heroicon name, or your own markup such as a logo
- `link_attributes:` With a title and href:, attributes for the title's link, such as data: { turbo_frame: "_top" }
- `open:` Starts a collapsible row open
- `padding:` (:md, :sm, :lg, :none) Its padding above and below: sm a step less, for a dense list, lg a step more; its sides stay, so its text lines up with the group's other rows and heading. none drops it all, for content that pads itself
- `subtitle:` A second line under the title
- `tone:` (:default, :destructive) destructive is the row that deletes or leaves: destructive ink, and a destructive hover on a link or button

## lc_list_choice

Rails:

```ruby
lc_list_choice(title = nil, name:, value:, checked: false, type: :radio, subtitle: nil, icon: nil, disabled: false, input_attributes: {}, **attributes, &block)
```

TypeScript:

`LcListChoice`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcListChoice
  title
  name
  value
  checked={false}
  type="radio"
  subtitle?
  icon?
  disabled={false}
  inputAttributes={{}}
  {...attributes}
>
  {children}
</LcListChoice>
```

- `checked:` Starts chosen
- `disabled:` Disables its hidden input
- `icon:` As on lc_list_row
- `input_attributes:` Attributes for the hidden input
- `name:` The input's name
- `subtitle:` As on lc_list_row
- `type:` (:radio, :checkbox) A radio, or a checkbox for a choice of several
- `value:` The input's value

## lc_list_item

Rails:

```ruby
lc_list_item(title, subtitle: nil, icon: nil, link: nil, link_attributes: {}, tone: :default, as: :div, **attributes, &block)
```

TypeScript:

`LcListItem`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcListItem
  title
  subtitle?
  icon?
  link?
  linkAttributes={{}}
  tone="default"
  as="div"
  {...attributes}
>
  {children}
</LcListItem>
```

- `as:` The element; :button makes it one action filling its row
- `link:` Links the title to this URL and stretches the link over the row it sits in
- `link_attributes:` Attributes for the title's link
- `tone:` (:default, :destructive) As on lc_list_row
- As above: `icon:`, `subtitle:`

## lc_list_field

Rails:

```ruby
lc_list_field(label, icon: nil, id: nil, variant: :surface, as: :div, **attributes, &block)
```

TypeScript:

`LcListField`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcListField label icon? id? variant="surface" as="div" {...attributes}>
  {children}
</LcListField>
```

- `as:` (:div, :fieldset, :span) fieldset names a group of controls with a legend; span sits inside phrasing content
- `icon:` Stands for the label in a narrow row; the label stays the accessible name
- `id:` Makes the label a <label> for the control with this id
- `variant:` (:surface, :plain) plain drops the row's panel, for a field drawn inside another element, such as a collapsible's summary

## lc_row_link

Rails:

```ruby
lc_row_link(href = nil, current: false, pressed: nil, bleed: false, as: nil, **attributes, &block)
```

TypeScript:

`LcRowLink`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcRowLink href current={false} pressed? bleed={false} as? {...attributes}>
  {children}
</LcRowLink>
```

- `as:` (:a, :button, :label) label wraps a control, such as a radio, that the row picks; a link with href, a button without by default
- `bleed:` Pulls the row out by its own padding, so its text lines up with a padded card's and its hover has room
- `current:` (false, true, :page, :auto) On a link, its aria-current: true marks the chosen one of its set, page the page the reader is on, and auto marks page when the link's URL is the page's
- `pressed:` (true, false) On a button: true or false makes it a toggle; pass false to the other rows of the set, and leave it out on a row that only opens something

## Examples

Settings:

Rails:

```erb
<%= lc_list_section "Sign-in methods", id: "my-list_group-methods", footnote: "Keep at least one way to sign in.", class: "w-full max-w-md" do %>
  <%= lc_list_group do %>
    <%= lc_list_row "Email", subtitle: "ada@example.com", icon: "envelope" do %>
      <%= lc_button "Change", variant: :secondary, size: :sm %>
    <% end %>
    <%= lc_list_row "Passkey", subtitle: "Not set up", icon: "key" do %>
      <%= lc_button "Add", variant: :secondary, size: :sm %>
    <% end %>
    <%= lc_list_row "Sign-in alerts", subtitle: "Email me when a new device signs in", icon: "bell", as: :label, class: "cursor-pointer" do %>
      <%= lc_switch nil, bare: true, name: "alerts", checked: true %>
    <% end %>
    <%= lc_list_row "Recovery codes", icon: "document-text", href: "#recovery-codes" do %>
      <%= lc_icon "chevron-right", variant: :mini, class: "size-5 text-muted-foreground rtl:rotate-180" %>
    <% end %>
    <%= lc_list_row "Laptop", subtitle: "Signed in 2 hours ago", icon: "computer-desktop", href: "#laptop" do %>
      <%= lc_icon_button "Sign out", icon: "arrow-right-start-on-rectangle", size: :sm, tooltip: true %>
    <% end %>
    <%= lc_list_row "Delete account", icon: "trash", as: :button, tone: :destructive %>
  <% end %>
<% end %>
```

TypeScript:

```tsx
<LcListSection
  heading="Sign-in methods"
  id="my-list_group-methods"
  footnote="Keep at least one way to sign in."
  class="w-full max-w-md"
>
  <LcListGroup>
    <LcListRow title="Email" subtitle="ada@example.com" icon="envelope">
      <LcButton variant="secondary" size="sm">Change</LcButton>
    </LcListRow>
    <LcListRow title="Passkey" subtitle="Not set up" icon="key">
      <LcButton variant="secondary" size="sm">Add</LcButton>
    </LcListRow>
    <LcListRow
      title="Sign-in alerts"
      subtitle="Email me when a new device signs in"
      icon="bell"
      as="label"
      class="cursor-pointer"
    >
      <LcSwitch bare name="alerts" checked />
    </LcListRow>
    <LcListRow title="Recovery codes" icon="document-text" href="#recovery-codes">
      <LcIcon name="chevron-right" variant="mini" class="size-5 text-muted-foreground rtl:rotate-180" />
    </LcListRow>
    <LcListRow title="Laptop" subtitle="Signed in 2 hours ago" icon="computer-desktop" href="#laptop">
      <LcIconButton label="Sign out" icon="arrow-right-start-on-rectangle" size="sm" tooltip />
    </LcListRow>
    <LcListRow title="Delete account" icon="trash" as="button" tone="destructive" />
  </LcListGroup>
</LcListSection>
```

Edit dinner for two or a group:

Rails:

```erb
<%# Two separate forms. The app saves one payer ID, never the search query. This static example returns the same group for every query. In production filter by q and answer with lc_combobox_results for the requested frame. %>
<div class="flex flex-wrap gap-related">
  <% { "pair" => "Edit for two", "group" => "Edit for a group" }.each do |size, label| %>
    <% id = "my-list_group-#{size}" %>
    <%= lc_dialog id: id, title: "Edit expense", label: label, detents: :large do |dialog| %>
      <form method="post" class="flex flex-col gap-inset" data-controller="expense-editor" data-action="submit->expense-editor#save input->expense-editor#edit">
        <%= lc_list_group do %>
          <%= lc_list_field "Description", id: "#{id}-description" do %>
            <%= lc_input variant: :plain, id: "#{id}-description", name: "description", value: "Dinner at Ichiran", required: true %>
          <% end %>
          <%= lc_list_field "Amount (¥)", id: "#{id}-amount" do %>
            <div>
              <%= lc_input variant: :plain, id: "#{id}-amount", name: "amount", value: "1280", inputmode: "numeric", aria: { describedby: "#{id}-error" } %>
              <p id="<%= id %>-error" hidden class="text-small text-destructive" data-expense-editor-target="error"></p>
            </div>
          <% end %>
          <%= lc_list_field "Paid by", as: :fieldset do %>
            <% if size == "pair" %>
              <%= lc_toggle_group label: "Paid by", name: "payer", value: "ada", variant: :pills, size: :sm do %>
                <%= lc_toggle_group_item "Ada", value: "ada", input_attributes: { id: "#{id}-ada" } %>
                <%= lc_toggle_group_item "Grace", value: "grace", input_attributes: { id: "#{id}-grace" } %>
              <% end %>
            <% else %>
              <input type="hidden" name="payer" value="sora">
              <%= lc_button "Sora", variant: :secondary, data: { expense_editor_target: "person", action: "expense-editor#search" } %>
            <% end %>
          <% end %>
        <% end %>
        <% if size == "group" %>
          <div data-expense-editor-target="search" hidden class="flex flex-col gap-related">
            <div data-action="lc-combobox:change->expense-editor#choose">
              <%= lc_combobox id: "dinner-member", label: "Find a payer", placeholder: "Find a payer", src: "/combobox/payers.html" %>
            </div>
            <%= lc_button "Cancel search", variant: :secondary, data: { action: "expense-editor#cancel" } %>
          </div>
        <% end %>
        <p role="status" data-expense-editor-target="status"></p>
        <%= dialog.footer do %>
          <%= dialog.close "Close" %>
          <%= lc_button "Save", type: :submit %>
        <% end %>
      </form>
    <% end %>
  <% end %>
</div>
```

TypeScript:

```tsx
<div class="flex flex-wrap gap-related">
  {Object.entries({ pair: "Edit for two", group: "Edit for a group" }).map(([size, label]) => {
    const id = `my-list_group-${size}`
    return (
      <LcDialog id={id} title="Edit expense" label={label} detents="large">
        <form method="post" class="flex flex-col gap-inset" data-controller="expense-editor" data-action="submit->expense-editor#save input->expense-editor#edit">
          <LcListGroup>
            <LcListField label="Description" id={`${id}-description`}>
              <LcInput variant="plain" id={`${id}-description`} name="description" value="Dinner at Ichiran" required />
            </LcListField>
            <LcListField label="Amount (¥)" id={`${id}-amount`}>
              <div>
                <LcInput variant="plain" id={`${id}-amount`} name="amount" value="1280" inputmode="numeric" aria-describedby={`${id}-error`} />
                <p id={`${id}-error`} hidden class="text-small text-destructive" data-expense-editor-target="error"></p>
              </div>
            </LcListField>
            <LcListField label="Paid by" as="fieldset">
              {size === "pair" ? (
                <LcToggleGroup label="Paid by" name="payer" value="ada" variant="pills" size="sm">
                  <LcToggleGroupItem label="Ada" value="ada" inputAttributes={{ id: `${id}-ada` }} />
                  <LcToggleGroupItem label="Grace" value="grace" inputAttributes={{ id: `${id}-grace` }} />
                </LcToggleGroup>
              ) : (
                <>
                  <input type="hidden" name="payer" value="sora" />
                  <LcButton variant="secondary" data-expense-editor-target="person" data-action="expense-editor#search">Sora</LcButton>
                </>
              )}
            </LcListField>
          </LcListGroup>
          {size === "group" && (
            <>
              <div data-expense-editor-target="search" hidden class="flex flex-col gap-related">
                <div data-action="lc-combobox:change->expense-editor#choose">
                  <LcCombobox id="dinner-member" label="Find a payer" placeholder="Find a payer" src="/combobox/payers.html" />
                </div>
                <LcButton variant="secondary" data-action="expense-editor#cancel">Cancel search</LcButton>
              </div>
            </>
          )}
          <p role="status" data-expense-editor-target="status"></p>
          <LcDialog.Footer>
            <LcDialog.Close label="Close" />
            <LcButton type="submit">Save</LcButton>
          </LcDialog.Footer>
        </form>
      </LcDialog>
    )
  })}
</div>
```

expense_editor_controller.js:

```js
import { Controller } from "@hotwired/stimulus"

export default class extends Controller {
  static targets = ["person", "search", "error", "status"]

  search() {
    this.searchTarget.hidden = false
    this.searchTarget.querySelector("input").focus()
  }

  choose({ detail: { option, value, label } }) {
    if (!option) return
    this.element.elements.payer.value = value
    this.personTarget.textContent = label
    this.cancel()
    this.edit()
  }

  cancel() {
    this.personTarget.focus()
    this.searchTarget.hidden = true
    const query = this.searchTarget.querySelector("input")
    query.value = ""
    query.dispatchEvent(new Event("input", { bubbles: true }))
  }

  edit(event) {
    this.statusTarget.textContent = ""
    if (event?.target.name !== "amount") return
    event.target.removeAttribute("aria-invalid")
    this.errorTarget.hidden = true
    this.errorTarget.textContent = ""
  }

  save(event) {
    event.preventDefault()
    const form = this.element
    const draft = new FormData(form)
    if (!/^[1-9]\d*$/.test(draft.get("amount"))) {
      this.errorTarget.textContent = "Enter at least ¥1 in whole yen."
      this.errorTarget.hidden = false
      form.elements.amount.setAttribute("aria-invalid", "true")
      form.elements.amount.focus()
      return
    }
    // The static demo saves locally. An app sends this snapshot to its expense endpoint.
    this.saved = draft
    this.statusTarget.textContent = "Expense saved."
  }
}
```

Split dinner and undo a removal:

Rails:

```erb
<%# The app owns the editable rows and saves a snapshot. Set data-lc-leaving="local" on an inert row to play its close on either host. Undo drops the marker and restores the draft without another request. Use confirmation for changes that cannot be undone. %>
<div class="w-full max-w-md" data-controller="expense-split">
  <form class="flex flex-col gap-inset" data-action="submit->expense-split#save input->expense-split#edit">
    <div class="flex flex-wrap items-center justify-between gap-related">
      <p class="tabular-nums">Total <output data-expense-split-target="total">¥1,280</output></p>
      <%= lc_button "Add person", variant: :secondary, data: { action: "expense-split#add" } %>
    </div>
    <%= lc_list_group data: { lc_list_motion: "li", expense_split_target: "list" } do %>
      <% [ [ "Ada", 480 ], [ "Grace", 400 ], [ "Sora", 400 ] ].each_with_index do |(name, yen), index| %>
        <li id="my-list_group-share-<%= index %>" class="flex items-center gap-tight p-related">
          <%= lc_input name: "name[#{index}]", value: name, aria: { label: "Person #{index + 1}" }, placeholder: "Name", required: true %>
          <%= lc_input class: "text-end tabular-nums", name: "yen[#{index}]", value: yen, aria: { label: "Yen for person #{index + 1}" }, inputmode: "numeric", pattern: "[0-9]+", required: true %>
          <%= lc_icon_button "Remove person #{index + 1}", icon: "minus-circle", data: { action: "expense-split#remove" } %>
        </li>
      <% end %>
    <% end %>
    <div class="flex items-center justify-between gap-related">
      <%= lc_button "Save split", type: :submit %>
      <p role="status" data-expense-split-target="status"></p>
    </div>
  </form>
  <template data-expense-split-target="blank">
    <li id="my-list_group-share-new" class="flex items-center gap-tight p-related">
      <%= lc_input name: "name[new]", aria: { label: "Person new" }, placeholder: "Name", required: true %>
      <%= lc_input class: "text-end tabular-nums", name: "yen[new]", aria: { label: "Yen for person new" }, inputmode: "numeric", pattern: "[0-9]+", required: true %>
      <%= lc_icon_button "Remove person new", icon: "minus-circle", data: { action: "expense-split#remove" } %>
    </li>
  </template>
  <%= lc_toast_region id: "my-list_group-undo", data: { expense_split_target: "region" } %>
  <template data-expense-split-target="notice">
    <%= lc_toast timeout: 10000 do |toast| %>
      <% toast.action { lc_button("Undo", size: :sm, variant: :secondary, data: { action: "expense-split#undo" }) } %>
      Person removed.
    <% end %>
  </template>
</div>
```

TypeScript:

```tsx
<div class="w-full max-w-md" data-controller="expense-split">
  <form class="flex flex-col gap-inset" data-action="submit->expense-split#save input->expense-split#edit">
    <div class="flex flex-wrap items-center justify-between gap-related">
      <p class="tabular-nums">Total <output data-expense-split-target="total">¥1,280</output></p>
      <LcButton variant="secondary" data-action="expense-split#add">Add person</LcButton>
    </div>
    <LcListGroup data-lc-list-motion="li" data-expense-split-target="list">
      {["Ada", "Grace", "Sora"].map((name, index) => (
        <li id={`my-list_group-share-${index}`} class="flex items-center gap-tight p-related">
          <LcInput name={`name[${index}]`} value={name} aria-label={`Person ${index + 1}`} placeholder="Name" required />
          <LcInput class="text-end tabular-nums" name={`yen[${index}]`} value={index === 0 ? 480 : 400} aria-label={`Yen for person ${index + 1}`} inputmode="numeric" pattern="[0-9]+" required />
          <LcIconButton label={`Remove person ${index + 1}`} icon="minus-circle" data-action="expense-split#remove" />
        </li>
      ))}
    </LcListGroup>
    <div class="flex items-center justify-between gap-related">
      <LcButton type="submit">Save split</LcButton>
      <p role="status" data-expense-split-target="status"></p>
    </div>
  </form>
  <template data-expense-split-target="blank">
    <li id="my-list_group-share-new" class="flex items-center gap-tight p-related">
      <LcInput name="name[new]" aria-label="Person new" placeholder="Name" required />
      <LcInput class="text-end tabular-nums" name="yen[new]" aria-label="Yen for person new" inputmode="numeric" pattern="[0-9]+" required />
      <LcIconButton label="Remove person new" icon="minus-circle" data-action="expense-split#remove" />
    </li>
  </template>
  <LcToastRegion id="my-list_group-undo" data-expense-split-target="region" />
  <template data-expense-split-target="notice">
    <LcToast timeout={10000}>
      <LcToast.Action><LcButton size="sm" variant="secondary" data-action="expense-split#undo">Undo</LcButton></LcToast.Action>
      Person removed.
    </LcToast>
  </template>
</div>
```

expense_split_controller.js:

```js
import { Controller } from "@hotwired/stimulus"

export default class extends Controller {
  static targets = ["list", "blank", "total", "region", "notice", "status"]

  connect() {
    // A restored page may have a gap, or no people left at all.
    const ids = Array.from(this.listTarget.children, (row) => Number(row.id.split("-").at(-1)))
    this.next = Math.max(-1, ...ids) + 1
  }

  edit() {
    this.statusTarget.textContent = ""
    const fields = this.listTarget.querySelectorAll('input[name^="yen"]:enabled')
    const sum = Array.from(fields).reduce((total, field) => total + Number(field.value), 0)
    this.totalTarget.textContent = Number.isSafeInteger(sum) ? `¥${sum.toLocaleString("en")}` : "—"
  }

  add() {
    const row = this.blankTarget.content.firstElementChild.cloneNode(true)
    const id = this.next++
    row.id = row.id.replace(/new$/, id)
    for (const input of row.querySelectorAll("input")) {
      input.name = input.name.replace("new", id)
    }
    for (const control of row.querySelectorAll("[aria-label]")) {
      control.ariaLabel = control.ariaLabel.replace(/new$/, id + 1)
    }
    row.dataset.lcMotion = "added"
    this.listTarget.append(row)
    row.querySelector("input").focus()
    this.edit()
  }

  remove({ currentTarget }) {
    const row = currentTarget.closest("li")
    const rows = Array.from(this.listTarget.children).filter((item) => !item.inert)
    const index = rows.indexOf(row)
    const next = rows[index + 1] ?? rows[index - 1]
    const focus = next?.querySelector("button") ?? this.element.querySelector("button")
    focus.focus()
    this.removed = { row, index }
    row.inert = true
    for (const input of row.querySelectorAll("input")) input.disabled = true
    delete row.dataset.lcMotion
    row.dataset.lcLeaving = "local"
    Promise.allSettled(row.getAnimations().map((animation) => animation.finished)).then(() => {
      if (row.inert) row.remove()
    })
    this.regionTarget.replaceChildren(this.noticeTarget.content.cloneNode(true))
    this.edit()
  }

  undo() {
    if (!this.removed) return
    const { row, index } = this.removed
    this.removed = null
    delete row.dataset.lcLeaving
    row.inert = false
    for (const input of row.querySelectorAll("input")) input.disabled = false
    if (!row.isConnected) this.listTarget.insertBefore(row, this.listTarget.children[index] ?? null)
    row.querySelector("input").focus()
    this.edit()
  }

  async save(event) {
    event.preventDefault()
    const button = event.currentTarget.querySelector('[type="submit"]')
    if (button.disabled) return
    button.disabled = true
    const snapshot = new FormData(event.currentTarget)
    this.statusTarget.textContent = "Saving…"
    try {
      await this.persist(snapshot)
      if (this.statusTarget.textContent) this.statusTarget.textContent = "Split saved."
    } catch {
      this.statusTarget.textContent = "Couldn’t save. Your changes are here. Try again."
    } finally {
      button.disabled = false
    }
  }

  // Replace this local save with a request. A reply never replaces the editor.
  async persist(snapshot) {
    this.saved = snapshot
  }
}
```
