# Spinner

An action in progress.

Online: https://ui.lostcoords.com/components/spinner

## lc_spinner

```ruby
lc_spinner(size: :md, label: "Loading…", **attributes)
```

- `label:` Announced with role="status"; nil hides the spinner, for one beside text that says what is loading
- `size:` (:sm, :md, :lg) Its size

## Examples

Sizes and labels:

```erb
<%= lc_spinner size: :sm %>
<%= lc_spinner label: "Loading projects" %>
<%= lc_spinner size: :lg %>
```
