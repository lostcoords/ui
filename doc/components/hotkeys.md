# Hotkeys

Keyboard shortcuts on links and buttons, and a dialog that lists them.

Online: https://ui.lostcoords.com/components/hotkeys

## lc_hotkeys_dialog

Rails:

```ruby
lc_hotkeys_dialog(title: "Keyboard shortcuts", **attributes)
```

TypeScript:

`LcHotkeysDialog`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcHotkeysDialog({ title = "Keyboard shortcuts", ...attributes })
```

- `title:` Its heading

Events: `lc-hotkey:fire`

## Keyboard and ARIA

- `?`: Opens the list of the shortcuts a person can use now
- `Escape`: Closes the list
- `aria-keyshortcuts`: On each element with data-lc-hotkey, its keys as the reader's platform names them; a sequence gets none, since ARIA can't say one
- `<dialog>`: The list, a modal dialog whose id is always lc-hotkeys, so data-lc-dialog-open="lc-hotkeys" on a button of yours opens it

## Examples

Shortcuts, sequences and the ? dialog:

Rails:

```erb
<%# In the layout, once: ? opens it, listing the shortcuts a person can use now. A button of yours opens it with data-lc-dialog-open="lc-hotkeys", its fixed id. %>
<%= lc_hotkeys_dialog %>

<div class="flex flex-wrap items-center gap-content">
  <%= lc_inline role: "group", aria: { label: "Format" }, data: { lc_hotkey_group: "Format" } do %>
    <%= lc_toggle "Bold", data: { lc_hotkey: "b" } %>
    <%= lc_toggle "Italic", data: { lc_hotkey: "i" } %>
  <% end %>
  <%= lc_inline data: { lc_hotkey_group: "Go to" } do %>
    <%= lc_link "Inbox", "#inbox", data: { lc_hotkey: "g i" } %>
    <%= lc_link "Archive", "#archive", data: { lc_hotkey: "g a" } %>
  <% end %>
  <%= lc_button "Keyboard shortcuts", variant: :secondary, aria: { haspopup: "dialog", controls: "lc-hotkeys", keyshortcuts: "?" }, data: { lc_dialog_open: "lc-hotkeys" } %>
</div>
```

TypeScript:

```tsx
<LcHotkeysDialog />
<div class="flex flex-wrap items-center gap-content">
  <LcInline role="group" aria-label="Format" data-lc-hotkey-group="Format">
    <LcToggle label="Bold" data-lc-hotkey="b" />
    <LcToggle label="Italic" data-lc-hotkey="i" />
  </LcInline>
  <LcInline data-lc-hotkey-group="Go to">
    <LcLink url="#inbox" data-lc-hotkey="g i">Inbox</LcLink>
    <LcLink url="#archive" data-lc-hotkey="g a">Archive</LcLink>
  </LcInline>
  <LcButton
    variant="secondary"
    aria-haspopup="dialog"
    aria-controls="lc-hotkeys"
    aria-keyshortcuts="?"
    data-lc-dialog-open="lc-hotkeys"
  >
    Keyboard shortcuts
  </LcButton>
</div>
```

Grading with 1 to 4:

Rails:

```erb
<%# A study card graded from the keyboard: 1 to 4 press the grades. %>
<%= lc_toggle_group label: "Grade" do %>
  <%= lc_toggle_group_item "Again", value: "again", data: { lc_hotkey: "1" } %>
  <%= lc_toggle_group_item "Hard", value: "hard", data: { lc_hotkey: "2" } %>
  <%= lc_toggle_group_item "Good", value: "good", data: { lc_hotkey: "3" } %>
  <%= lc_toggle_group_item "Easy", value: "easy", data: { lc_hotkey: "4" } %>
<% end %>
```

TypeScript:

```tsx
<LcToggleGroup label="Grade">
  <LcToggleGroupItem label="Again" value="again" data-lc-hotkey="1" />
  <LcToggleGroupItem label="Hard" value="hard" data-lc-hotkey="2" />
  <LcToggleGroupItem label="Good" value="good" data-lc-hotkey="3" />
  <LcToggleGroupItem label="Easy" value="easy" data-lc-hotkey="4" />
</LcToggleGroup>
```
