# Code block

Source code with a copy button; several sources get a tab each.

Online: https://ui.lostcoords.com/components/code_block

## lc_code_block

Rails:

```ruby
lc_code_block(source = nil, id: nil, label: nil, language: nil, title: nil, max_lines: 10, copy: true, attached: false, **attributes, &block)
```

TypeScript:

`LcCodeBlock`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcCodeBlock
  id?
  label?
  language?
  title?
  maxLines={10}
  copy
  attached={false}
  {...attributes}
>
  {children}
  <LcCodeBlock.Source />
</LcCodeBlock>
```

- `attached:` (only `lc_code_block`) Joins the block to what is above it inside a surface that rounds both: square corners and a hairline on top, as under the preview of a card with no padding
- `copy:` (true, :hover; only `lc_code_block`) true shows the copy button always; hover shows it while a pointer is over the block or focus is in it
- `id:` (only `lc_code_block`) The id the block's parts start from; a random one by default
- `label:` (only `lc_code_block`) Names the block: the tab list of several sources, and the region and the copy button of one
- `language:` (only `lc_code_block`, `source`) What the code is written in, such as ruby, erb or tsx: the language tag, and the data-language the highlighter reads
- `max_lines:` (only `lc_code_block`) The lines a long source shows before a button that shows the rest; nil shows every line
- `title:` (only `lc_code_block`, `source`) A name for a block of one source, shown beside its language

Rails:

Parts:

- `code.source(text, label = nil, language: nil, title: nil, value: nil, icon: nil, **attributes, &block)`: `icon:` (only `source`) An icon before its tab's label (see lc_icon); `language:` (only `lc_code_block`, `source`) What the code is written in, such as ruby, erb or tsx: the language tag, and the data-language the highlighter reads; `title:` (only `lc_code_block`, `source`) A name for a block of one source, shown beside its language; `value:` (only `source`) What the source is called in code; its label by default

TypeScript:

Parts:

- `<LcCodeBlock.Source label language? title? value? icon? {...attributes}> {children} </LcCodeBlock.Source>`: `icon:` (only `source`) An icon before its tab's label (see lc_icon); `language:` (only `lc_code_block`, `source`) What the code is written in, such as ruby, erb or tsx: the language tag, and the data-language the highlighter reads; `title:` (only `lc_code_block`, `source`) A name for a block of one source, shown beside its language; `value:` (only `source`) What the source is called in code; its label by default

## Keyboard and ARIA

Pattern: [Tabs](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/)
- `ArrowLeft` `ArrowRight`: With several sources, selects the previous or next source and shows it; past either end it wraps round
- `Home` `End`: Selects the first or the last source
- `role=tablist`: With several sources, the row of tabs, named by label:
- `role=tabpanel`: Each source, named by its tab; the others are hidden
- `role=region`: The code of a block of one source, named by label: when it has one

## Examples

One source:

Rails:

```erb
<%= lc_code_block "bin/rails server", id: "my-code_block-run", language: :shell, label: "Start the server" %>
<%= lc_code_block "def greeting(name)\n  \"Hello, \#{name}\"\nend", id: "my-code_block-greeting", language: :ruby, label: "Greeting", title: "greeting.rb" %>
```

TypeScript:

```tsx
<LcCodeBlock id="my-code_block-run" language="shell" label="Start the server">
  bin/rails server
</LcCodeBlock>
<LcCodeBlock id="my-code_block-greeting" language="ruby" label="Greeting" title="greeting.rb">
  def greeting(name) "Hello, #{"{"}name{"}"}" end
</LcCodeBlock>
```
