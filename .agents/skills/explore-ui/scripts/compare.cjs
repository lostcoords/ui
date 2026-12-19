// Run from a project that already has Playwright. All example paths point to local files.
const fs = require("node:fs")
const path = require("node:path")
const { pathToFileURL } = require("node:url")
const { createRequire } = require("node:module")

function draft(arg) {
  const eq = arg.indexOf("=")
  if (eq < 1) throw Error(`Expected Label=path.html#state, got ${arg}`)
  const [file, ...fragment] = arg.slice(eq + 1).split("#")
  if (!/\.html?$/i.test(file) || !fs.statSync(file).isFile())
    throw Error(`Expected a local HTML file: ${file}`)
  const url = pathToFileURL(path.resolve(file))
  url.hash = fragment.join("#")
  return { label: arg.slice(0, eq), url: url.href }
}

async function capture(browser, item, width, height, out, index) {
  const page = await browser.newPage({
    viewport: { width, height },
    colorScheme: process.env.THEME || "light",
    reducedMotion: "reduce",
    serviceWorkers: "block",
  })
  const failures = []
  page.on("pageerror", (error) => failures.push(error.message))
  page.on("requestfailed", (req) => failures.push(`Failed request: ${req.url().slice(0, 110)}`))
  await page.route(/^https?:/, (route) => route.abort())
  try {
    await page.goto(item.url)
    if (process.env.READY) await page.locator(process.env.READY).first().waitFor({ timeout: 5000 })
    const problems = await page.evaluate(async () => {
      await document.fonts.ready
      const visible = Array.from(document.images).filter((img) => {
        const box = img.getBoundingClientRect()
        return box.width && box.height && box.top < innerHeight && box.bottom > 0
      })
      const broken = await Promise.all(
        visible.map((img) =>
          img.decode().then(
            () => null,
            () => `Image failed: ${img.alt || img.src.slice(0, 80)}`,
          ),
        ),
      )
      if (document.documentElement.scrollWidth > innerWidth + 1)
        broken.push("Page overflows horizontally")
      return broken.filter(Boolean)
    })
    const png = await page.screenshot({
      path: path.join(out, `${index + 1}-${width}.png`),
      animations: "disabled",
    })
    for (const message of new Set([...failures, ...problems])) {
      console.error(`${item.label} (${width}): ${message}`)
      process.exitCode = 1
    }
    return { label: item.label, src: `data:image/png;base64,${png.toString("base64")}` }
  } finally {
    await page.close()
  }
}

async function board(browser, images, width, height, out) {
  const gap = 24
  const cell = Math.min(720, width)
  const page = await browser.newPage({
    viewport: {
      width: (cell + gap) * images.length + gap,
      height: Math.ceil((height * cell) / width) + 100,
    },
  })
  try {
    await page.setContent(`<style>
      body { display:flex; gap:${gap}px; margin:${gap}px; background:#18212a; color:white; font:600 19px system-ui }
      figure { margin:0; width:${cell}px; overflow-wrap:anywhere }
      img { display:block; width:100%; margin-top:16px; border-radius:12px }
    </style>`)
    await page.evaluate(async (items) => {
      for (const { label, src } of items) {
        const figure = document.createElement("figure")
        figure.textContent = label
        const img = new Image()
        img.src = src
        figure.append(img)
        document.body.append(figure)
        await img.decode()
      }
    }, images)
    await page.screenshot({ path: path.join(out, `compare-${width}.png`), fullPage: true })
  } finally {
    await page.close()
  }
}

async function main() {
  const [out, ...specs] = process.argv.slice(2)
  if (!out || !specs.length)
    throw Error('Usage: node compare.cjs NEW_DIRECTORY "Label=draft.html#state" ...')
  const drafts = specs.map(draft)
  const api = createRequire(path.resolve("package.json"))("playwright")
  const engine = process.env.ENGINE || "chromium"
  if (!["chromium", "webkit", "firefox"].includes(engine)) throw Error("Unknown Playwright engine")
  const browser = await api[engine].launch()
  try {
    fs.mkdirSync(out)
    for (const [w, h] of [
      [390, 844],
      [320, 720],
      [1440, 960],
    ]) {
      const images = []
      for (const [i, item] of drafts.entries())
        images.push(await capture(browser, item, w, h, out, i))
      await board(browser, images, w, h, out)
      console.log(`${w}px: ${path.resolve(out, `compare-${w}.png`)}`)
    }
  } finally {
    await browser.close()
  }
}
main().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
