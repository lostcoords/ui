# Link

Inline text links with a visible underline.

Online: https://ui.lostcoords.com/components/link

## lc_link

```ruby
lc_link(content = nil, url = nil, tone: :default, stretch: false, **attributes, &block)
```

- `stretch:` Covers the card or list row it sits in, which shows its focus ring; its text stays the name, and other controls stay above it
- `tone:` (:default, :muted, :primary) Its colour: default is the text's own, or muted or primary

## Examples

Tones:

```erb
<%= lc_stack gap: :related do %>
  <%= lc_text do %>Read the <%= lc_link "installation guide", "/installation.html" %> before you start.<% end %>
  <%= lc_text size: :small, tone: :muted do %>Questions? <%= lc_link "Contact support", "/components/link.html", tone: :muted %>.<% end %>
  <%= lc_text do %>See <%= lc_link "what's new", "/components/link.html", tone: :primary %> in this release.<% end %>
<% end %>
```
