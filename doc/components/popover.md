# Popover

Content anchored to a trigger.

Online: https://ui.lostcoords.com/components/popover

## lc_popover

Rails:

```ruby
lc_popover(label:, title: nil, id:, align: :end, panel_attributes: {}, side: :bottom, trigger: :button, trigger_variant: nil, trigger_size: :md, icon: "ellipsis-vertical", trigger_attributes: {}, hover: false, **attributes, &block)
```

TypeScript:

`LcPopover`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcPopover
  label
  title?
  id
  align="end"
  panelAttributes={{}}
  side="bottom"
  trigger="button"
  triggerVariant?
  triggerSize="md"
  icon="ellipsis-vertical"
  triggerAttributes={{}}
  hover={false}
  {...attributes}
>
  {children}
  <LcPopover.Trigger />
</LcPopover>
```

- `align:` (:end, :start, :center) How the panel lines up along its trigger's edge; start and end follow the writing direction
- `hover:` A hint: it also opens while a mouse rests on the trigger and closes when the pointer leaves the trigger and the panel. A tap, a click or a key toggles it as for any popover, and a click while it is open from a hover keeps it open
- `icon:` The icon trigger's Heroicon
- `id:` The panel's id
- `label:` Names the trigger, and the panel unless title: does
- `panel_attributes:` Attributes for the panel, such as its width. class: and the rest land on the outer element: the host around the trigger and the panel, or the panel itself with trigger: false
- `side:` (:bottom, :top) The edge of its trigger it opens from; a panel that doesn't fit flips
- `title:` A heading that names the panel
- `trigger:` (:button, :icon, false, HTML) button (the label), icon (an icon button named by the label), rendered HTML for the icon button's content, or false for the panel alone, inside an element of yours marked data-lc-popover that also holds its triggers (lc_popover_trigger_attributes); the kit runs the panel from that mark
- `trigger_attributes:` Attributes for the default trigger
- `trigger_size:` (:sm, :md, :lg) The trigger's size
- `trigger_variant:` (:primary, :secondary, :outline, :ghost, :glass, :inset) The trigger's lc_button variant. Without one the button trigger is secondary and the icon trigger is quiet, a ghost whose icon grows when it is hovered, focused or open; with one the icon trigger takes that variant's fill

Rails:

Parts:

- `popover.trigger(**attributes, &block)`

TypeScript:

Parts:

- `<LcPopover.Trigger {...attributes}>{children}</LcPopover.Trigger>`

Events: `lc-popover:before-open`, `lc-popover:close`, `lc-popover:open`

## lc_popover_trigger_attributes

Rails:

```ruby
lc_popover_trigger_attributes(id, **attributes)
```

TypeScript:

`LcPopoverTriggerAttributes`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcPopoverTriggerAttributes id {...attributes} />
```

## Keyboard and ARIA

- `Escape`: Closes it and puts focus back on its trigger
- `aria-haspopup`: dialog, on the trigger, with aria-expanded while it is open and aria-controls naming it
- `role=dialog`: The panel, named by label:; it isn't modal, and focus leaving it closes it

## Keyboard and ARIA

- `aria-haspopup`: menu or dialog, with aria-expanded and aria-controls naming the panel

## Examples

Anchored content:

Rails:

```erb
<%= lc_popover id: "my-popover-popover", label: "Project details", title: "Design system" do %>
  <p class="text-sm text-muted-foreground">Updated a moment ago by Alex.</p>
<% end %>
```

TypeScript:

```tsx
<LcPopover id="my-popover-popover" label="Project details" title="Design system">
  <p class="text-sm text-muted-foreground">Updated a moment ago by Alex.</p>
</LcPopover>
```
