// The form a query and a text are compared in: NFKC (full-width ＵＳＤ, half-width ｾﾝ), katakana
// folded into hiragana (かふぇ finds カフェ), lower-cased in the page's language (a lang that is no
// language tag, such as en_US, lower-cases without one).
export function normalize(text, locale = globalThis.document?.documentElement.lang || undefined) {
  const folded = String(text ?? "")
    .normalize("NFKC")
    .replace(/[ァ-ヶ]/g, (kana) => String.fromCharCode(kana.charCodeAt(0) - 0x60))
  try {
    return folded.toLocaleLowerCase(locale).trim()
  } catch {
    return folded.toLowerCase().trim()
  }
}
