// engines: chromium webkit
async function _verifyDockLabels(page) {
  page.setDefaultTimeout(10000)
  const origin = await page.evaluate(() => location.origin)
  const checks = []
  const verify = (condition, message) => {
    if (!condition) throw new Error(message)
    checks.push(message)
  }
  const dock = 'main nav[data-slot=nav-list][data-layout="dock"]'

  // Five long labels at 320px, in English and Japanese: the dock fits its pill, no label is cut
  // short with an ellipsis, Japanese words stay whole, and every cell is the same height. An
  // English word too long for its cell hyphenates; a browser without an English hyphenation
  // dictionary (headless Chromium) has nowhere to break it, so there the label check is skipped.
  await page.setViewportSize({ width: 320, height: 700 })
  await page.goto(`${origin}/components/nav_list.html`)
  await page.locator('[data-controller~="showcase"]').waitFor()
  const labels = {
    en: ["Settlements", "Transactions", "Statistics", "Recurring", "Attachments"],
    ja: ["精算", "取引履歴", "統計情報", "メンバー一覧", "添付ファイル"],
  }
  for (const [lang, words] of Object.entries(labels)) {
    const fit = await page.evaluate(
      ({ selector, lang, words }) => {
        const nav = document.querySelector(selector)
        const list = nav.querySelector("ul")
        while (list.children.length < words.length) {
          const copy = list.lastElementChild.cloneNode(true)
          copy.querySelector("a").removeAttribute("aria-current")
          list.append(copy)
        }
        nav.lang = lang
        const links = [...nav.querySelectorAll("a")]
        links.forEach((link, i) => {
          link.querySelector("span").textContent = words[i]
        })
        const probe = document.createElement("span")
        probe.lang = lang
        Object.assign(probe.style, { display: "inline-block", width: "3em", hyphens: "auto" })
        probe.textContent = "hyphenation"
        document.body.append(probe)
        const hyphenates = probe.scrollWidth <= probe.clientWidth + 1
        probe.remove()
        const box = nav.getBoundingClientRect()
        const heights = links.map((link) => link.getBoundingClientRect().height)
        return {
          hyphenates,
          inView: box.left >= 0 && box.right <= window.innerWidth,
          listFits: list.scrollWidth <= list.clientWidth + 1,
          labelsInside: links.every((link) => {
            const cell = link.getBoundingClientRect()
            const label = link.querySelector("span").getBoundingClientRect()
            return label.left >= cell.left - 0.5 && label.right <= cell.right + 0.5
          }),
          noEllipsis: links.every(
            (link) => getComputedStyle(link.querySelector("span")).textOverflow !== "ellipsis",
          ),
          equal: Math.max(...heights) - Math.min(...heights) < 1,
        }
      },
      { selector: dock, lang, words },
    )
    verify(
      fit.inView && fit.listFits && fit.noEllipsis && fit.equal,
      `${lang}: a five-item dock with long labels fits its pill at 320, without an ellipsis, its cells one height: ${JSON.stringify(fit)}`,
    )
    if (lang === "ja" || fit.hyphenates)
      verify(fit.labelsInside, `${lang}: every label wraps inside its cell: ${JSON.stringify(fit)}`)
  }

  return checks
}
