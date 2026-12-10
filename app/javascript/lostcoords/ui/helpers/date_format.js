// A date or time field's value written out in a locale, as lc_input(format:) shows it under the
// field: "2026-12-10" is "2026年12月10日" in Japanese with the long style. The value is a wall
// clock with no zone, so it is read and written in UTC and never shifts by the browser's offset.
const VALUES = {
  date: /^(\d{4,})-(\d\d)-(\d\d)$/,
  month: /^(\d{4,})-(\d\d)$/,
  time: /^()()()(\d\d):(\d\d)/,
  "datetime-local": /^(\d{4,})-(\d\d)-(\d\d)T(\d\d):(\d\d)/,
}

const MONTHS = { short: "numeric", medium: "short", long: "long", full: "long" }

// Intl's options for each type and style. A time is hours and minutes: a longer timeStyle would
// add seconds and a zone the value doesn't have.
function options(type, style) {
  switch (type) {
    case "date":
      return { dateStyle: style }
    case "month":
      return { year: "numeric", month: MONTHS[style] }
    case "time":
      return { timeStyle: "short" }
    default:
      return { dateStyle: style, timeStyle: "short" }
  }
}

// The text for a value, or "" for an empty or unfinished one.
export function formatDateValue(type, value, locale, style = "long") {
  const parts = VALUES[type]?.exec(value ?? "")
  if (!parts) return ""

  const [year, month, day, hours = 0, minutes = 0] = parts.slice(1).map((part) => Number(part || 0))
  const date = new Date(Date.UTC(2000, Math.max(month - 1, 0), day || 1, hours, minutes))
  if (year) date.setUTCFullYear(year)
  try {
    return new Intl.DateTimeFormat(locale || undefined, {
      ...options(type, style),
      timeZone: "UTC",
    }).format(date)
  } catch {
    return new Intl.DateTimeFormat(undefined, { ...options(type, style), timeZone: "UTC" }).format(
      date,
    )
  }
}
