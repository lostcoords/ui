# Theme switcher

Light, dark or the device's own appearance, applied before the first paint.

Online: https://ui.lostcoords.com/components/theme

## lc_theme_switcher

Rails:

```ruby
lc_theme_switcher(label: nil, value: nil, name: nil, persist_url: nil, variant: :segmented, icon_only: false, **attributes)
```

TypeScript:

`LcThemeSwitcher`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcThemeSwitcher label? value? name? persistUrl? variant="segmented" iconOnly={false} {...attributes} />
```

- `icon_only:` (only `lc_theme_switcher`) Shows each choice as its icon, its label kept for assistive technology
- `label:` (only `lc_theme_switcher`) Names the group; toggle and switch are named Dark theme by default
- `name:` (only `lc_theme_switcher`) Its radios' name, for a form of yours; numbered by default, so two switchers on a page stay two groups; the menu's id starts with it
- `persist_url:` (only `lc_theme_switcher`) Where a pick is also saved: the choice goes to it as a PATCH of theme=<choice>, with the CSRF token when the page has one, for an app that keeps the theme in a cookie or its server prefs because its anonymous HTML is cached; a failure shows the request toast
- `value:` (:system, :light, :dark; only `lc_theme_switcher`) The choice your server knows; without one the browser checks the stored choice
- `variant:` (:segmented, :menu, :toggle, :switch; only `lc_theme_switcher`) segmented shows the three choices; menu is one icon button, the choice's icon, that opens them as a menu; toggle is one icon button, pressed while the page is dark, that flips light and dark; switch is a menu item (in an lc_menu) that does the same

## lc_theme_script

Rails:

```ruby
lc_theme_script(storage_key: "lostcoords_ui:theme", choice: nil, default: :system, force: nil, dark_reader: false, nonce: true, **attributes)
```

TypeScript:

`LcThemeScript`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcThemeScript storageKey="lostcoords_ui:theme" choice? default="system" force? darkReader={false} nonce {...attributes} />
```

- `choice:` (:system, :light, :dark; only `lc_theme_script`) The choice your server saved, which wins over the browser's: system, light or dark
- `dark_reader:` (only `lc_theme_script`) Dark Reader's dark mode (data-darkreader-scheme="dark" on <html>) turns the kit's dark theme on
- `default:` (:system, :light, :dark; only `lc_theme_script`) The choice of a person who has made none: system follows the device; light or dark never does until they choose system
- `force:` (:light, :dark; only `lc_theme_script`) This page's theme whatever the choice, light or dark, through Turbo visits too (a light-only public page); nil follows the choice
- `nonce:` (only `lc_theme_script`) true takes the request's Content Security Policy nonce; a string is the nonce; false renders none
- `storage_key:` (only `lc_theme_script`) The localStorage key that keeps the choice

Events: `lc-theme:change`

## lc_theme_color_meta_tag

Rails:

```ruby
lc_theme_color_meta_tag(content: "#ffffff", **attributes)
```

TypeScript:

`LcThemeColorMetaTag`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcThemeColorMetaTag content="#ffffff" {...attributes} />
```

- `content:` (only `lc_theme_color_meta_tag`) The colour the browser's bars take before the script reads the page's background

## Keyboard and ARIA

Pattern: [Radio group](https://www.w3.org/WAI/ARIA/apg/patterns/radio/)
- `ArrowLeft` `ArrowRight`: In the segmented switcher, chooses the previous or next theme
- `Enter`: In variant: :menu, on the trigger, opens the themes as a menu; on a theme, chooses it. On variant: :toggle or :switch, flips light and dark
- `role=radiogroup`: The segmented switcher of native radios, named by label:
- `role=menuitemradio`: With variant: :menu, each theme, aria-checked on the one chosen
- `aria-pressed`: With variant: :toggle, true while the page is dark
- `role=menuitemcheckbox`: With variant: :switch, aria-checked while the page is dark

## Examples

Light, dark and system:

Rails:

```erb
<%# In the layout's <head>, before the stylesheet: the stored choice applies before the first paint. %>
<%= lc_theme_script storage_key: "lostcoords-ui:theme" %>
<%= lc_stack gap: :inset, class: "min-w-0 items-center" do %>
  <%= lc_theme_switcher class: "max-w-full overflow-x-auto", data: { lc_transition_name: "theme-switcher" } %>
  <%= lc_theme_switcher icon_only: true %>
<% end %>
```

TypeScript:

```tsx
<LcThemeScript storageKey="lostcoords-ui:theme" />
<LcStack gap="inset" class="min-w-0 items-center">
  <LcThemeSwitcher class="max-w-full overflow-x-auto" data-lc-transition-name="theme-switcher" />
  <LcThemeSwitcher iconOnly />
</LcStack>
```
