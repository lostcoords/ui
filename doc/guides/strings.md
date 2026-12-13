# Strings and languages

The words the kit shows, and how to change them.

## What the kit says

The kit has its own text: a dialog's Close, a failed request's toast, the count under a combobox. English, Japanese and Spanish ship with it, and any other locale reads English. Your app's text stays yours. The kit takes only the locale from the host.

## Change a word

Every string has a key under `lostcoords.ui`.

Rails:

```text
ja:
  lostcoords:
    ui:
      dialog:
        cancel: "やめる"
```

TypeScript:

```tsx
import { connectLocale } from "@lostcoords/ui/jsx"
import { ja } from "@lostcoords/ui/locales"

connectLocale(() => request.locale, {
  ja: { ...ja, dialog: { ...ja.dialog, cancel: "やめる" } },
})
```

In Rails, a locale file of yours overrides any key. In TypeScript, `connectLocale` takes overrides as its second argument: spread the kit's pack and change what you need.

## Choose the locale

Rails:

The kit reads `I18n.locale` on every render.

TypeScript:

The getter in [Installation](https://ui.lostcoords.com/installation#ts-connect) is called on every render, so a server that renders two requests at once never mixes their locales. A regional locale such as `ja-JP` reads its language's text, and an unknown one reads English.

Online: https://ui.lostcoords.com/strings
