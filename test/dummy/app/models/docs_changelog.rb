# A made-up app's release notes, eight to a page, for the infinite scroll example.
module DocsChangelog
  Entry = Data.define(:title, :date)

  PER_PAGE = 8
  ENTRIES = [
    [ "Offline maps for saved places", "Dec 9" ], [ "Split a bill by item", "Dec 2" ], [ "Shared trips show who's going", "Nov 25" ],
    [ "Receipts read in Japanese", "Nov 18" ], [ "Reminders the day before you leave", "Nov 11" ], [ "Dark mode follows the system", "Nov 4" ],
    [ "Faster search across every trip", "Oct 28" ], [ "Export a trip as a PDF", "Oct 21" ], [ "Photos keep their place on the map", "Oct 14" ],
    [ "Currency rates update hourly", "Oct 7" ], [ "Invite with a link", "Sep 30" ], [ "Notes on any stop", "Sep 23" ],
    [ "Drag stops to reorder a day", "Sep 16" ], [ "Weather on each day of a trip", "Sep 9" ], [ "Spanish and Japanese", "Sep 2" ],
    [ "Archive past trips", "Aug 26" ], [ "Totals by category", "Aug 19" ], [ "Undo a deleted expense", "Aug 12" ],
    [ "Trips sync between devices", "Aug 5" ], [ "The first release", "Jul 29" ]
  ].map { |title, date| Entry.new(title:, date:) }.freeze

  def self.pages = 1..ENTRIES.size.ceildiv(PER_PAGE)
  def self.page(number) = ENTRIES.slice((number - 1) * PER_PAGE, PER_PAGE)
  def self.next_page(number) = (number + 1 if number < pages.last)
end
