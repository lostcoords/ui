# Snap sheet

A sheet that stays on a phone's screen over a full-screen view, such as a map's results, and rests at three heights: peek, half and full.

Online: https://ui.lostcoords.com/components/snap_sheet

## lc_snap_sheet

Rails:

```ruby
lc_snap_sheet(until: :sm, rests: [:peek, :half, :full], snap: nil, handle_attributes: {}, **attributes, &block)
```

TypeScript:

`LcSnapSheet`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcSnapSheet
  until="sm"
  rests={["peek", "half", "full"]}
  snap?
  handleAttributes={{}}
  {...attributes}
>
  {children}
  <LcSnapSheet.Body />
</LcSnapSheet>
```

- `handle_attributes:` Attributes for the handle; aria: { label: } names it
- `rests:` (%i[peek half full], %i[peek full], %i[half full]) The heights it rests at, lowest first: the handle steps through them and a drag lands on the nearest. Focusing a text field opens the sheet to its highest rest unless the field is in a popover or modal dialog. It returns to the previous rest when the keyboard closes. A header with a heading and buttons uses the same centred title and inset as a modal sheet.
- `snap:` (:peek, :half, :full) The rest it shows as the page loads; the lowest by default
- `until:` (:sm, :md, :lg, false) The breakpoint from which it is a plain element in your own frame, or false for a sheet at every width

Rails:

Parts:

- `sheet.body(**attributes, &block)`

TypeScript:

Parts:

- `<LcSnapSheet.Body {...attributes}>{children}</LcSnapSheet.Body>`

Events: `lc-snap-sheet:settle`, `lc-snap-sheet:snap`

## Keyboard and ARIA

- `Enter` `Space`: On the handle, steps up through the rests and back to the lowest
- `ArrowUp` `ArrowDown`: On the handle, moves to the next rest up or down, and stops at the ends
- `Home` `End`: On the handle, moves to the lowest or the highest rest
- `<button>`: The handle, named by handle_attributes: { aria: { label: } }
- `aria-expanded`: On the handle: false at the lowest rest, true at any higher one. A change the visitor makes, by drag or keys, is announced as "Sheet at half height" in the page's language

## Examples

Three rests: peek, half and full:

Rails:

```erb
<%# The three rests, a maps app's sheet: peek shows a line or two over the view behind it, half shares the screen with it, and full is the sheet's own, where its body scrolls. A drag follows the finger and lands on the rest its speed carries it to, a flick moves one rest, and the handle steps through them for a keyboard or a screen reader. Each rest's height is yours: --lc-snap-sheet-peek, -half and -full, in any length. The transformed frame holds the sheet's fixed position for this preview, and until: false makes it a sheet at every width; in an app it sits on the screen's bottom edge below until: (sm by default) and is your own panel from there up. %>
<div class="relative h-96 w-full max-w-sm overflow-hidden rounded-3xl bg-muted transform-gpu">
  <%= lc_snap_sheet id: "my-snap_sheet-sheet", until: false, style: "--lc-snap-sheet-peek: 6rem; --lc-snap-sheet-half: 13rem; --lc-snap-sheet-full: 22rem" do |sheet| %>
    <div class="flex shrink-0 items-start justify-between gap-related px-inset pb-related">
      <%= lc_heading "12 cafés", size: :subheading, level: 3 %>
      <%= lc_button "Show all", variant: :secondary, size: :sm, data: { action: "lc-snap-sheet#settle", lc_snap_sheet_snap_param: "full" } %>
    </div>
    <%= sheet.body class: "px-inset pb-inset" do %>
      <%= lc_list_group do %>
        <% [ "Sagyo Cafe Shibuya", "Komorebi Coffee", "Late Desk Ebisu", "Paper Moon Roasters", "Quiet Corner Daikanyama", "Window Seat Harajuku" ].each do |name| %>
          <%= lc_list_row name, subtitle: "Power outlets, Wi-Fi", icon: "map-pin", href: "##{name.parameterize}" %>
        <% end %>
      <% end %>
    <% end %>
  <% end %>
</div>
```

TypeScript:

```tsx
<div class="relative h-96 w-full max-w-sm overflow-hidden rounded-3xl bg-muted transform-gpu">
  <LcSnapSheet
    id="my-snap_sheet-sheet"
    until={false}
    style="--lc-snap-sheet-peek: 6rem; --lc-snap-sheet-half: 13rem; --lc-snap-sheet-full: 22rem"
  >
    <div class="flex shrink-0 items-start justify-between gap-related px-inset pb-related">
      <LcHeading size="subheading" level={3}>12 cafés</LcHeading>
      <LcButton
        variant="secondary"
        size="sm"
        data-action="lc-snap-sheet#settle"
        data-lc-snap-sheet-snap-param="full"
      >
        Show all
      </LcButton>
    </div>
    <LcSnapSheet.Body class="px-inset pb-inset">
      <LcListGroup>
        {[
          "Sagyo Cafe Shibuya",
          "Komorebi Coffee",
          "Late Desk Ebisu",
          "Paper Moon Roasters",
          "Quiet Corner Daikanyama",
          "Window Seat Harajuku"
        ].map((name) => (
          <LcListRow
  title={name}
  subtitle="Power outlets, Wi-Fi"
  icon="map-pin"
  href={`#${name.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-")}`}
/>
        ))}
      </LcListGroup>
    </LcSnapSheet.Body>
  </LcSnapSheet>
</div>
```
