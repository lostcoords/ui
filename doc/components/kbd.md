# Keyboard key

A key or a shortcut, named as the reader's platform names it.

Online: https://ui.lostcoords.com/components/kbd

## lc_kbd

Rails:

```ruby
lc_kbd(keys, **attributes)
```

TypeScript:

`LcKbd`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcKbd({ keys, ...attributes })
```

## Examples

Shortcuts:

Rails:

```erb
<dl class="grid grid-cols-[auto_1fr] items-center gap-x-content gap-y-related text-sm">
  <dt><%= lc_kbd "mod+k" %></dt>
  <dd>Search</dd>
  <dt><%= lc_kbd "mod+shift+p" %></dt>
  <dd>Open the command list</dd>
  <dt><%= lc_kbd "up" %> <%= lc_kbd "down" %></dt>
  <dd>Move between results</dd>
  <dt><%= lc_kbd "esc" %></dt>
  <dd>Close</dd>
</dl>
```

TypeScript:

```tsx
<dl class="grid grid-cols-[auto_1fr] items-center gap-x-content gap-y-related text-sm">
  <dt><LcKbd keys="mod+k" /></dt>
  <dd>Search</dd>
  <dt><LcKbd keys="mod+shift+p" /></dt>
  <dd>Open the command list</dd>
  <dt>
    <LcKbd keys="up" />
    <LcKbd keys="down" />
  </dt>
  <dd>Move between results</dd>
  <dt><LcKbd keys="esc" /></dt>
  <dd>Close</dd>
</dl>
```

In a sentence:

Rails:

```erb
<p class="max-w-80 text-sm">Press <%= lc_kbd "shift+enter" %> for a new line, or <%= lc_kbd "mod+enter" %> to send.</p>
```

TypeScript:

```tsx
<p class="max-w-80 text-sm">
  Press <LcKbd keys="shift+enter" /> for a new line, or <LcKbd keys="mod+enter" /> to send.
</p>
```
