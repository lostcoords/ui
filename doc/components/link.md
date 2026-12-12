# Link

Inline text links with a visible underline.

Online: https://ui.lostcoords.com/components/link

## lc_link

```ruby
lc_link(content = nil, url = nil, tone: :default, size: :default, stretch: false, **attributes, &block)
```

- `size:` (:default, :small) Its type size: the text's own by default, or small for a citation or a secondary link under body text
- `stretch:` Covers the card or list row it sits in, which shows its focus ring; its text stays the name, and other controls stay above it
- `tone:` (:default, :muted, :primary) Its colour: default is the text's own, or muted or primary

## Examples

Tones:

```erb
<%= lc_stack gap: :related do %>
  <%= lc_text do %>Read the <%= lc_link "installation guide", "/installation.html" %> before you start.<% end %>
  <%= lc_text size: :small, tone: :muted do %>Questions? <%= lc_link "Contact support", "/components/link.html", tone: :muted %>.<% end %>
  <%= lc_text do %>See <%= lc_link "what's new", "/components/link.html", tone: :primary %> in this release.<% end %>
  <%= lc_text do %>Booked through the hotel. <%= lc_link "Cancellation terms", "/components/link.html", size: :small, tone: :muted %><% end %>
<% end %>
```
