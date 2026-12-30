# Dialog

A focused task, with a sheet layout on phones. To review one action on the same record, keep its key facts visible and switch the prompt and actions in place. A separate modal covers the previous sheet on phones. Dismissing it restores the sheet with its form and scroll position intact.

Online: https://ui.lostcoords.com/components/dialog

## lc_dialog

Rails:

```ruby
lc_dialog(id:, title:, description: nil, label: nil, trigger: :button, trigger_variant: nil, trigger_size: :md, icon: nil, variant: :modal, anchored: false, size: nil, detents: :fit, open: false, edge: nil, page_url: nil, keep_in_frame: false, close_label: nil, side: nil, align: nil, title_align: :start, trigger_attributes: {}, **attributes, &block)
```

TypeScript:

`LcDialog`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcDialog
  id
  title
  description?
  label?
  trigger="button"
  triggerVariant?
  triggerSize="md"
  icon?
  variant="modal"
  anchored={false}
  size?
  detents="fit"
  open={false}
  edge?
  pageUrl?
  keepInFrame={false}
  closeLabel?
  side?
  align?
  titleAlign="start"
  triggerAttributes={{}}
  {...attributes}
>
  {children}
  <LcDialog.Trigger />
  <LcDialog.Footer />
  <LcDialog.Close />
</LcDialog>
```

- `align:` (:end, :start, :center) How a context or anchored dialog lines up along that edge, as on lc_popover; start and end follow the writing direction
- `anchored:` Opens a dialog of any size beside the control that opened it from sm up, over a clear backdrop, as a picker panel does
- `close_label:` Names the ✕
- `description:` A line under the title that describes it
- `detents:` (:fit, :large, %i[medium large]) As on lc_sheet
- `edge:` (:start, :end) A drawer at every width, against the screen's start or end edge: a menu or a filter panel. sm wide unless size: says
- `icon:` The trigger's Heroicon: the icon trigger's glyph, or beside the button trigger's label
- `id:` The dialog's id
- `keep_in_frame:` With open:, closing leaves it where it arrived, as on lc_sheet
- `label:` Names the trigger; needed unless trigger: false or a trigger part renders your own
- `open:` Opens it as it arrives: a dialog in a Turbo frame's response or a stream opens by itself, and once closed leaves a frame it is all the contents of (lc_modal_frame). Pair it with trigger: false
- `page_url:` With open:, the address the page takes on a visit of its own, as on lc_sheet
- `side:` (:bottom, :top) The edge of the control that opened a context or anchored dialog that it opens from, as on lc_popover: bottom opens it below, top above, and it flips where there is no room. Without side: and align: it grows upward from the control's bottom end corner
- `size:` (:sm, :md, :lg, :xl) Its width from sm up; below sm every dialog is a sheet as wide as the screen. A modal is md by default
- `title:` The heading that names it
- `title_align:` (:start, :center) center puts the title and description in the middle of the header from sm up, the ✕ kept in the corner; phones centre them already
- `trigger:` (:button, :icon, false, HTML) button (the label), icon (an icon button named by the label), rendered HTML for the icon button's content, or false for the dialog alone. Any element with data-lc-dialog-open="<id>" opens it too, and openDialog does
- `trigger_attributes:` Attributes for the default trigger
- `trigger_size:` (:sm, :md, :lg) The trigger's size
- `trigger_variant:` (:primary, :secondary, :outline, :ghost, :glass, :inset) The trigger's lc_button variant. Without one the button trigger is secondary and the icon trigger is quiet, a ghost whose icon grows when it is hovered, focused or open; with one the icon trigger takes that variant's fill
- `variant:` (:modal, :context) context is compact, over a light scrim, and opens beside the control that opened it, as a menu's follow-up does

Rails:

Parts:

- `dialog.trigger(**attributes, &block)`
- `dialog.footer(**attributes, &block)`
- `dialog.close(label = nil, **attributes)`

TypeScript:

Parts:

- `<LcDialog.Trigger {...attributes}>{children}</LcDialog.Trigger>`
- `<LcDialog.Footer {...attributes}>{children}</LcDialog.Footer>`
- `<LcDialog.Close label {...attributes} />`

Events: `lc-dialog:close`, `lc-dialog:open`, `lc-dialog:step`

## lc_confirm_dialog

Rails:

```ruby
lc_confirm_dialog(**attributes)
```

TypeScript:

`LcConfirmDialog`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcConfirmDialog {...attributes} />
```

## lc_sheet

Rails:

```ruby
lc_sheet(detents: :fit, size: nil, open: false, edge: nil, page_url: nil, keep_in_frame: false, **attributes, &block)
```

TypeScript:

`LcSheet`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcSheet
  detents="fit"
  size?
  open={false}
  edge?
  pageUrl?
  keepInFrame={false}
  {...attributes}
>
  {children}
  <LcSheet.Header />
  <LcSheet.Close />
  <LcSheet.Footer />
</LcSheet>
```

- `detents:` (:fit, :large, %i[medium large]) Where a phone sheet rests: fit is its content's height, large fills the screen, %i[medium large] opens at half height and expands with a drag or a tap on the grabber. Use a full sheet (:large) for forms. Keep half sheets for buttons, lists and choices. Focusing a text field in a half sheet expands it to full height. Put actions needed while typing in the header. The keyboard can cover the footer. A heading between two buttons centres the title and aligns the actions with the content inset. A form directly after the header scrolls independently. For a smoother reveal, put data-lc-sheet-content on a plain wrapper around all the fields directly inside the form. Leave the wrapper free of transforms. Set enterkeyhint=done on a single-line input to dismiss the phone keyboard without submitting. If Chrome on Android pans the sheet when the keyboard opens, add interactive-widget=resizes-content to the existing viewport meta tag. This resizes the whole page, so check other fixed controls too.
- `edge:` (:start, :end) A drawer at every width: full height against the screen's start or end edge, sliding in from it, at lc_dialog's width (sm by default). It has no detents
- `keep_in_frame:` With open:, closing leaves it where it arrived, frame and all, for its trigger to open again
- `open:` Opens it as it arrives: a sheet in a Turbo frame's response or a stream opens by itself, and once closed leaves a frame it is all the contents of
- `page_url:` With open:, the address the page takes as the sheet arrives on a visit of its own: the page behind it, so a reload or a save's refresh shows that page. Loaded into a frame by a link, it leaves the address alone
- `size:` (:sm, :md, :lg, :xl) Draws the dialog's frame at lc_dialog's width from sm up; without it the frame is yours

Rails:

Parts:

- `sheet.header(**attributes, &block)`
- `sheet.close(label, **attributes)`
- `sheet.footer(**attributes, &block)`

TypeScript:

Parts:

- `<LcSheet.Header {...attributes}>{children}</LcSheet.Header>`
- `<LcSheet.Close label {...attributes} />`
- `<LcSheet.Footer {...attributes}>{children}</LcSheet.Footer>`

Events: `lc-sheet:before-close`, `lc-sheet:exit`

## lc_modal_frame

Rails:

```ruby
lc_modal_frame(id: "modal", remote_dialog: false, **attributes, &block)
```

TypeScript:

`LcModalFrame`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcModalFrame id="modal" remoteDialog={false} {...attributes}>{children}</LcModalFrame>
```

- `id:` The frame's id, which links name in data-turbo-frame, or in hx-target under htmx
- `remote_dialog:` (false, true, :fit) A link with data-lc-remote-dialog naming the dialog opens it and loads this body. Use true to reserve a scrolling body or fit to let the content set its height and the surrounding dialog scroll. A skeleton keeps the loading announcement for screen readers only.

Events: `lc-remote-dialog:before-open`, `lc-remote-dialog:error`, `lc-remote-dialog:load`

## Keyboard and ARIA

Pattern: [Dialog (modal)](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/)
- `Escape`: Returns from review to the details or closes the dialog and puts focus back on what opened it
- `<dialog>`: Opened with showModal(), so the page behind it is inert; named by its title and described by description:
- `aria-haspopup`: dialog, on its trigger, with aria-controls naming it

## Keyboard and ARIA

Pattern: [Alert dialog](https://www.w3.org/WAI/ARIA/apg/patterns/alertdialog/)
- `Escape`: Cancels
- `role=alertdialog`: The dialog, named by its title and described by its message

## Keyboard and ARIA

Pattern: [Dialog (modal)](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/)
- `Escape`: Closes it
- `<dialog>`: A modal dialog, named by aria: { label: } or { labelledby: }
- `aria-expanded`: On the grabber of a sheet with two heights: true at the larger one

## Keyboard and ARIA

- `role=dialog`: What it holds: an lc_dialog with open:, named by its title. The frame adds no role of its own
- `aria-busy`: true on the frame, set by the host, while a link's page loads into it

## Examples

Modal:

Rails:

```erb
<%= lc_dialog id: "my-dialog-dialog", title: "Create project", description: "Projects group pages and members.", label: "New project" do |dialog| %>
  <form method="dialog" class="flex flex-col gap-inset">
    <%= lc_field label: "Project name", id: "my-dialog-dialog-name" do |field| %>
      <%= lc_input name: "project[name]", **field %>
    <% end %>
    <%= dialog.footer do %>
      <%= dialog.close %>
      <%= lc_button "Create project", type: :submit %>
    <% end %>
  </form>
<% end %>
```

TypeScript:

```tsx
<LcDialog
  id="my-dialog-dialog"
  title="Create project"
  description="Projects group pages and members."
  label="New project"
>
  <form method="dialog" class="flex flex-col gap-inset">
    <LcField label="Project name" id="my-dialog-dialog-name">
      {(field) => (
        <LcInput name="project[name]" {...field} />
      )}
    </LcField>
    <LcDialog.Footer>
      <LcDialog.Close />
      <LcButton type="submit">Create project</LcButton>
    </LcDialog.Footer>
  </form>
</LcDialog>
```

Review in the same dialog:

Rails:

```erb
<%= lc_dialog id: "my-dialog-invitation", title: "Invite Mina Chen", description: "mina@example.com", label: "Invite a reviewer", size: :sm do |dialog| %>
  <%= lc_text "Field notes · Viewer access" %>
  <%= lc_text "Mina can read the project and its files.", tone: :muted %>
  <%= lc_heading "Send this invitation?", level: 3, size: :compact, hidden: true, tabindex: -1, data: { lc_dialog_step: "review", lc_dialog_focus: true } %>
  <%= dialog.footer data: { lc_dialog_step: "details" } do %>
    <%= dialog.close %>
    <%= lc_button "Review", data: { lc_dialog_review: true } %>
  <% end %>
  <form method="dialog" data-lc-dialog-step="review" hidden>
    <%= dialog.footer do %>
      <%= lc_button "Back", variant: :secondary, data: { lc_dialog_back: true } %>
      <%= lc_button "Send invitation", type: :submit, value: "send" %>
    <% end %>
  </form>
<% end %>
```

TypeScript:

```tsx
<LcDialog
  id="my-dialog-invitation"
  title="Invite Mina Chen"
  description="mina@example.com"
  label="Invite a reviewer"
  size="sm"
>
  <LcText>Field notes · Viewer access</LcText>
  <LcText tone="muted">Mina can read the project and its files.</LcText>
  <LcHeading
    level={3}
    size="compact"
    hidden
    tabindex={-1}
    data-lc-dialog-step="review"
    data-lc-dialog-focus
  >
    Send this invitation?
  </LcHeading>
  <LcDialog.Footer data-lc-dialog-step="details">
    <LcDialog.Close />
    <LcButton data-lc-dialog-review>Review</LcButton>
  </LcDialog.Footer>
  <form method="dialog" data-lc-dialog-step="review" hidden>
    <LcDialog.Footer>
      <LcButton variant="secondary" data-lc-dialog-back>Back</LcButton>
      <LcButton type="submit" value="send">Send invitation</LcButton>
    </LcDialog.Footer>
  </form>
</LcDialog>
```
