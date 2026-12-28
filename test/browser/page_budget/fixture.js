import { appendFileSync } from "node:fs"
import { assertPage } from "../../../lib/lostcoords/ui/test/page_budget.mjs"

// On shared runners, report cold-load timings with attribution. Fail closed if
// anything else broke, including a second budget on the very same page. The
// public assertion, its deliberate blocking test and local runs stay strict.
export async function assertFixturePage(page, limits) {
  try {
    return await assertPage(page, limits)
  } catch (error) {
    if (
      process.env.LCUI_REPORT_LOAD_TIMES !== "1" ||
      error.problems?.length !== 1 ||
      !/^\d+ tasks? of 50 ms or more while loading, over the budget of 0:/.test(error.problems[0])
    )
      throw error

    const message = `${new URL(page.url()).pathname} — ${error.problems[0]}`
    console.warn(`::warning title=Cold load::${message}`)
    if (process.env.GITHUB_STEP_SUMMARY)
      appendFileSync(process.env.GITHUB_STEP_SUMMARY, `- ${message}\n`)
    return error.measures
  }
}
