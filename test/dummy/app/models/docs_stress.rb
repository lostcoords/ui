# Pages of 60 copies of one example each, for the performance spec: what a component costs when a
# page repeats it (a list of rated places, a feed of carousels, a table's rows). Each is a bare
# page, the kit and the docs' scripts with no docs chrome, at /stress/<unit>, left out of the
# navigation, the search index and the sitemap.
module DocsStress
  COPIES = 60

  # specimen: the docs example each copy renders, its EXAMPLE_ID made unique per copy; or source:,
  # ERB of its own for a unit whose example can't repeat (an id of its own, a docs-only controller).
  # copies: 1 for a source that repeats its own part (a table's rows) COPIES times.
  Unit = Data.define(:id, :specimen, :source, :copies) do
    def initialize(id:, specimen: nil, source: nil, copies: COPIES)
      super
    end

    def copy(number) = (source || Showcase::Example.new(specimen:, title: "", stage: :bare).source).gsub("EXAMPLE_ID", "stress-#{number}")
  end

  UNITS = [
    Unit.new(id: :rating, specimen: :rating_display),
    Unit.new(id: :tag_input, specimen: :tag_input),
    Unit.new(id: :carousel, specimen: :carousel),
    Unit.new(id: :combobox, specimen: :combobox),
    Unit.new(id: :pagination, specimen: :pagination),
    Unit.new(id: :progress, specimen: :progress),
    Unit.new(id: :meter, specimen: :meter_budget),
    Unit.new(id: :avatar, specimen: :avatar),
    Unit.new(id: :kbd, specimen: :kbd),
    Unit.new(id: :separator, specimen: :separator),
    # Every copy keeps the id its page answers with: the copies share it, as no real page would, so
    # each one that reaches the screen loads.
    Unit.new(id: :lazy_frame, specimen: :lazy_frame),
    Unit.new(id: :reveal, specimen: :reveal),
    # A list of rows with an action menu and a popover each: no controller per copy (helpers/panels).
    Unit.new(id: :menu, specimen: :row_menu),
    Unit.new(id: :popover, specimen: :open_popover),
    # One table, whose rows are the copies.
    Unit.new(id: :table_rows, copies: 1, source: <<~'ERB'),
      <%= lc_table label: "Expenses" do |table| %>
        <% table.actions "/expenses/bulk", method: :patch do %>
          <%= lc_button "Mark as settled", type: :submit, size: :sm, name: "status", value: "settled" %>
        <% end %>
        <thead>
          <tr>
            <%= table.select_all %>
            <th scope="col">Expense</th>
            <th scope="col">Paid by</th>
            <th scope="col" class="text-end">Amount</th>
          </tr>
        </thead>
        <tbody>
          <% DocsStress::COPIES.times do |number| %>
            <tr>
              <%= table.select number, label: "Expense #{number}" %>
              <th scope="row">Expense <%= number %></th>
              <td>Aiko</td>
              <td class="text-end tabular-nums">¥4,280</td>
            </tr>
          <% end %>
        </tbody>
      <% end %>
    ERB
    Unit.new(id: :copy_button, specimen: :copy_button),
    Unit.new(id: :share_button, specimen: :copy_button_share),
    # Available, as the docs example is: a waiting button renders the seconds left when the page is
    # built, so the export would change from build to build.
    Unit.new(id: :resend_button, source: '<%= lc_button "Resend code", available_at: Time.utc(2026, 1, 1, 9), variant: :secondary %>'),
    Unit.new(id: :hotkeys, source: <<~'ERB')
      <div class="flex items-center gap-content">
        <%= lc_button "Archive", variant: :secondary, data: { lc_hotkey: "e" } %>
        <%= lc_button "Snooze", variant: :secondary, data: { lc_hotkey: "s" } %>
      </div>
    ERB
  ].freeze

  def self.find(id) = UNITS.find { |unit| unit.id.to_s == id }
end
