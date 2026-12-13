import { expect, test, visit } from "./support.js"

// Han unification: one code point, a glyph form per language. Japanese text in a Chinese or
// Korean face is wrong kanji (直, 骨, 角, 令), and which face a browser reaches for depends on the
// OS and browser language unless the stack names the Japanese faces. This renders kit
// components with Japanese text and asks Chromium (CSS.getPlatformFontsForNode) which font drew
// each element's glyphs, under three browser locales.

// What may draw kana and kanji, by the family names the platforms report.
const JAPANESE =
  /^(Hiragino |YuGothic|Yu Gothic|Meiryo|Noto Sans (CJK )?JP|Noto Serif (CJK )?JP|BIZ UD|IPA|Source Han .* JP|MS (P)?Gothic)/i
const FOREIGN =
  /(PingFang|Heiti|Songti|STHeiti|STSong|YaHei|SimSun|SimHei|JhengHei|Malgun|Apple SD Gothic|Apple Gothic|Nanum|Noto Sans (CJK )?(SC|TC|KR|HK))/i

// Monospace text carries its own Latin and punctuation.
const LATIN_OK = /^(Menlo|Monaco|SF Mono|Courier|Consolas)/i
const MONO = new Set(["code", "code-block-comment", "prose-code"])

const FIXTURE = `
  <div id="fx" style="display:grid;gap:8px;padding:16px;max-width:560px">
    <h2 class="lc-heading" id="heading">見出しの文字:直骨角令</h2>
    <p class="lc-text" id="text">本文の文字。直す、骨、角、令和。</p>
    <p class="lc-text lc-text--eyebrow" id="eyebrow">今日の予定</p>
    <button class="lc-button lc-button--primary lc-button--md" id="button">保存して続ける</button>
    <input class="lc-input lc-input--outline lc-input--md" id="input" value="直す骨角令">
    <div class="lc-field"><p class="lc-text lc-text--small" id="hint">ヒント:全角でもかまいません</p></div>
    <div role="menu" class="lc-menu"><button type="button" class="lc-menu-item" role="menuitem" id="menu-item">削除する</button></div>
    <div class="lc-toast lc-toast--success" id="toast">保存しました</div>
    <span class="lc-badge lc-badge--primary" id="badge">新着</span>
    <code id="code">// 直したコメント</code>
    <pre><code id="code-block-comment">// 骨と角と令の説明</code></pre>
    <kbd class="lc-kbd" id="kbd">変換</kbd>
    <div class="lc-table-scroll"><table class="lc-table"><tbody><tr><th id="th">名前</th><td id="td">直子</td></tr></tbody></table></div>
    <h2 class="lc-dialog-title" id="dialog-title">プロジェクトを作成</h2>
    <div class="lc-prose" id="prose"><p id="prose-p">本文と<em id="em">強調</em>と<strong id="strong">太字</strong>と<code id="prose-code">直す</code>です。</p></div>
  </div>`

const IDS = [
  "heading",
  "text",
  "eyebrow",
  "button",
  "input",
  "hint",
  "menu-item",
  "toast",
  "badge",
  "code",
  "code-block-comment",
  "kbd",
  "th",
  "td",
  "dialog-title",
  "prose-p",
  "em",
  "strong",
  "prose-code",
]

async function fonts(page, ids) {
  const client = await page.context().newCDPSession(page)
  await client.send("DOM.enable")
  await client.send("CSS.enable")
  const { root } = await client.send("DOM.getDocument", { depth: 0 })
  const found = {}
  for (const id of ids) {
    const { nodeId } = await client.send("DOM.querySelector", {
      nodeId: root.nodeId,
      selector: `#${id}`,
    })
    const { fonts } = await client.send("CSS.getPlatformFontsForNode", { nodeId })
    found[id] = fonts.map((font) => font.familyName)
  }
  return found
}

async function render(page, { html, wrapper }) {
  await visit(page, "components/badge")
  await page.evaluate(
    ([lang, wrapper, fixture]) => {
      if (lang) document.documentElement.lang = lang
      const host = document.createElement("div")
      if (wrapper) host.lang = wrapper
      host.innerHTML = fixture
      document.body.prepend(host)
    },
    [html, wrapper, FIXTURE],
  )
  await page.evaluate(() => document.fonts.ready)
}

for (const locale of ["ja-JP", "zh-CN", "en-US"]) {
  test.describe(`browser locale ${locale}`, () => {
    test.use({ locale })
    test.skip(({ browserName }) => browserName !== "chromium", "CDP font reports are Chromium's")

    for (const [name, setup] of [
      ["a page in Japanese", { html: "ja" }],
      ["a Japanese passage in an English page", { html: "en", wrapper: "ja" }],
    ]) {
      test(`${name} draws every kana and kanji in a Japanese face`, async ({ page }) => {
        await render(page, setup)
        const found = await fonts(page, IDS)
        if (process.env.DEBUG_FONTS) console.log(locale, name, JSON.stringify(found))
        for (const [id, families] of Object.entries(found)) {
          expect(families.length, `${id} drew nothing`).toBeGreaterThan(0)
          for (const family of families) {
            expect(family, `${id} in ${family}`).not.toMatch(FOREIGN)
            if (LATIN_OK.test(family) && MONO.has(id)) continue
            expect(family, `${id} in ${family}`).toMatch(JAPANESE)
          }
        }
      })
    }

    test("an English passage in a Japanese page draws its Latin in no CJK face", async ({
      page,
    }) => {
      await render(page, { html: "ja" })
      await page.evaluate(() => {
        const passage = document.createElement("p")
        passage.id = "english"
        passage.lang = "en"
        passage.className = "lc-text"
        passage.textContent = "Save and continue"
        document.getElementById("fx").append(passage)
      })
      const { english } = await fonts(page, ["english"])
      for (const family of english) {
        expect(family).not.toMatch(FOREIGN)
        expect(family).not.toMatch(JAPANESE)
      }
    })
  })
}

test.describe("Japanese type rules", () => {
  const style = (page, id, ...names) =>
    page.evaluate(
      ([id, names]) => {
        const computed = getComputedStyle(document.getElementById(id))
        return Object.fromEntries(names.map((name) => [name, computed[name]]))
      },
      [id, names],
    )

  test.beforeEach(async ({ page }) => {
    await render(page, { html: "ja" })
  })

  test("emphasis is a dot over each character, not a synthesized slant", async ({ page }) => {
    const em = await style(page, "em", "fontStyle", "textEmphasisStyle")
    expect(em.fontStyle).toBe("normal")
    expect(em.textEmphasisStyle).toContain("sesame")
  })

  test("an italic an app sets on Japanese text is not synthesized either", async ({ page }) => {
    await page.evaluate(() => {
      document.getElementById("text").style.fontStyle = "italic"
    })
    expect((await style(page, "text", "fontSynthesisStyle")).fontSynthesisStyle).toBe("none")
  })

  test("a quote in prose takes no italic and Japanese quotation marks", async ({ page }) => {
    await page.evaluate(() => {
      document
        .getElementById("prose")
        .insertAdjacentHTML("beforeend", "<blockquote id=quote><p>引用</p></blockquote>")
    })
    const quote = await style(page, "quote", "fontStyle", "quotes")
    expect(quote.fontStyle).toBe("normal")
    expect(quote.quotes).toContain("「")
  })

  test("reading text sets a quarter em between kanji and Latin, a control's text does not", async ({
    page,
  }) => {
    expect((await style(page, "text", "textAutospace")).textAutospace).toBe("normal")
    expect((await style(page, "button", "textAutospace")).textAutospace).not.toBe("normal")
  })

  test("an eyebrow is not upper-cased and tracks no wider than reading text", async ({ page }) => {
    const eyebrow = await style(page, "eyebrow", "textTransform", "letterSpacing", "fontSize")
    expect(eyebrow.textTransform).toBe("none")
    expect(Number.parseFloat(eyebrow.letterSpacing)).toBeLessThanOrEqual(
      Number.parseFloat(eyebrow.fontSize) * 0.05,
    )
  })

  test("an app's own Latin face, --font-latin, leads the Japanese stack and keeps the Japanese faces behind it", async ({
    page,
  }) => {
    await page.evaluate(() =>
      document.documentElement.style.setProperty("--font-latin", '"Brand Sans"'),
    )
    const { fontFamily } = await style(page, "text", "fontFamily")
    expect(fontFamily.replace(/"/g, "").startsWith("Brand Sans")).toBe(true)
    expect(fontFamily).toContain("Hiragino Sans")
  })

  test("without one the system UI font leads, ahead of the Japanese faces", async ({ page }) => {
    const { fontFamily } = await style(page, "text", "fontFamily")
    expect(fontFamily.indexOf("-apple-system")).toBeGreaterThanOrEqual(0)
    expect(fontFamily.indexOf("-apple-system")).toBeLessThan(fontFamily.indexOf("Hiragino Sans"))
    expect(fontFamily).not.toContain("system-ui")
  })

  test("an English passage inside Japanese text keeps the app's Latin face and none of the Japanese faces", async ({
    page,
  }) => {
    await page.evaluate(() => {
      document.documentElement.style.setProperty("--font-latin", '"Brand Sans"')
      document
        .getElementById("fx")
        .insertAdjacentHTML("beforeend", '<p lang="en" class="lc-text" id="english-brand">Save</p>')
    })
    const { fontFamily } = await style(page, "english-brand", "fontFamily")
    expect(fontFamily.replace(/"/g, "").startsWith("Brand Sans")).toBe(true)
    expect(fontFamily).not.toContain("Hiragino")
  })

  test("Japanese in monospace text names the Japanese faces ahead of the mono stack", async ({
    page,
  }) => {
    for (const id of ["code", "code-block-comment", "prose-code"]) {
      const { fontFamily } = await style(page, id, "fontFamily")
      expect(fontFamily, id).toMatch(/^"?LC Japanese Mono"?,/)
    }
  })

  test("every kit text breaks strictly, and short text breaks between phrases", async ({
    page,
  }) => {
    for (const id of [
      "heading",
      "button",
      "badge",
      "toast",
      "dialog-title",
      "td",
      "hint",
      "menu-item",
      "input",
    ]) {
      expect((await style(page, id, "lineBreak")).lineBreak, id).toBe("strict")
    }
    // Chromium alone has auto-phrase.
    const phrases = await page.evaluate(() => CSS.supports("word-break", "auto-phrase"))
    for (const id of phrases ? ["heading", "button", "badge", "toast", "dialog-title", "th"] : []) {
      expect((await style(page, id, "wordBreak")).wordBreak, id).toBe("auto-phrase")
    }
  })

  test("ruby over a wrapped paragraph never lands on the line above", async ({ page }) => {
    const overlap = await page.evaluate(() => {
      const p = document.createElement("p")
      p.className = "lc-text"
      p.style.width = "8em"
      p.innerHTML = "<ruby>漢字<rt>かんじ</rt></ruby>".repeat(8)
      document.getElementById("fx").append(p)
      const rubies = [...p.querySelectorAll("ruby")]
      let worst = Number.POSITIVE_INFINITY
      for (let index = 1; index < rubies.length; index++) {
        const above = rubies[index - 1].getBoundingClientRect()
        const note = rubies[index].querySelector("rt").getBoundingClientRect()
        if (note.top > above.top + 1) worst = Math.min(worst, note.top - above.bottom)
      }
      return worst
    })
    expect(overlap).toBeGreaterThanOrEqual(-1)
  })
})
