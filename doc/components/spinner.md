# Spinner

An action in progress.

Online: https://ui.lostcoords.com/components/spinner

## lc_spinner

Rails:

```ruby
lc_spinner(size: :md, label: "Loading…", **attributes)
```

TypeScript:

`LcSpinner`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcSpinner({ size = "md", label = "Loading…", ...attributes })
```

- `label:` Announced with role="status"; nil hides the spinner, for one beside text that says what is loading
- `size:` (:sm, :md, :lg) Its size

## Examples

Sizes and labels:

Rails:

```erb
<%= lc_spinner size: :sm %>
<%= lc_spinner label: "Loading projects" %>
<%= lc_spinner size: :lg %>
```

TypeScript:

```tsx
<LcSpinner size="sm" />
<LcSpinner label="Loading projects" />
<LcSpinner size="lg" />
```
