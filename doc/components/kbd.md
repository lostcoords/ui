# Keyboard key

A key or a shortcut, named as the reader's platform names it.

Online: https://ui.lostcoords.com/components/kbd

## lc_kbd

```ruby
lc_kbd(keys, **attributes)
```

## Examples

Shortcuts:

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

In a sentence:

```erb
<p class="max-w-80 text-sm">Press <%= lc_kbd "shift+enter" %> for a new line, or <%= lc_kbd "mod+enter" %> to send.</p>
```
