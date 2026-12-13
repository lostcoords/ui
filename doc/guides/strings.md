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

## Japanese

Set `lang` on `<html>` from the locale. The browser picks the glyphs for kanji from it: without it, a browser set to Chinese can draw Japanese in Chinese forms. `assert_lc_views` and `lc-check` report an `<html>` without one.

Give every passage in another language its own `lang`, including the names in a language switcher: `English` is `lang="en"`, `日本語` is `lang="ja"`. A link to that language's page takes `hreflang` too.

Set your brand's Latin font as `--font-latin`. Japanese text uses it for Latin and digits, and Hiragino, Yu Gothic or Meiryo for kana and kanji. `--font-sans` does not reach Japanese text, which has its own stack.

While someone converts text with an IME, Enter, Escape and the arrow keys belong to the IME, and the kit ignores them. A character count counts graphemes, what a person sees as one character. `maxlength` counts UTF-16 units (𠮷 is 2) and Rails' `length` counts code points (a family emoji is 5), so the count can read lower than either limit. Search and type-ahead treat ひらがな and カタカナ, and full-width and half-width forms, as equal. A number field rewrites ０１２ as 012.

Online: https://ui.lostcoords.com/strings
