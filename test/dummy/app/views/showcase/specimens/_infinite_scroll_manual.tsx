const page = 1
const entries = [
  ["Offline maps for saved places", "Dec 9"],
  ["Split a bill by item", "Dec 2"],
  ["Shared trips show who's going", "Nov 25"],
  ["Receipts read in Japanese", "Nov 18"],
  ["Reminders the day before you leave", "Nov 11"],
  ["Dark mode follows the system", "Nov 4"],
  ["Faster search across every trip", "Oct 28"],
  ["Export a trip as a PDF", "Oct 21"],
]
const shown = "Showing 8 of 20"

<p id="release-notes-shown" class="text-sm text-muted-foreground">{shown}</p>
<LcInfiniteScroll id="release-notes" start="manual" next="/examples/changelog/2" itemsAttributes={{ class: "grid" }}>
  {entries.map(([title, date]) => (
      <li
        id={`note-${title.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-")}`}
        class="flex items-baseline justify-between gap-content border-b py-related"
      >
        <span>{title}</span>
        <span class="shrink-0 text-sm text-muted-foreground">{date}</span>
      </li>
  ))}
</LcInfiniteScroll>
{/* A later page's answer also updates the count above the list. */}
