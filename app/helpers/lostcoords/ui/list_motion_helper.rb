module Lostcoords::Ui
  module ListMotion
    extend Component
    component helpers: %i[lc_list_motion], variables: %w[--lc-motion-gap --lc-motion-lit],
      attributes: %w[data-lc-leaving data-lc-list-motion data-lc-motion data-lc-roll data-lc-roll-from data-lc-roll-to data-lc-rolling]
    element :ul, option: :as
    argument :block, "Its rows"
    option :as, "The element", default: :ul
    option :item, "A CSS selector for the rows that close when a refresh drops them, where they are not the list's own children (\"li:has(> h3), h3 + ul > li\")"
    aria "inert", "A row that is closing is inert, so focus and the pointer pass it by; one that comes back loses it"
    aria "aria-hidden", "The old value of a figure that is rolling to a new one, until the roll has played"
  end

  module ListMotionHelper
    # A list whose rows come, change and go through page refreshes (a Turbo morph), each with its
    # own motion. The server marks a row: `data-lc-motion="added"` opens it to its height and
    # raises its content; `data-lc-motion="saved"` lights it and rolls the figures in it that
    # changed. A row the refresh drops (it needs an id, or the morph rewrites each row into the next)
    # lets go of its content, then closes; one that comes back mid-close (an Undo) stays. A figure
    # with `data-lc-roll` rolls to its new value, up when it grew and down when it shrank: in a saved
    # row, or anywhere with data-lc-roll="always", such as a count. Under reduced motion only the
    # light stays. `import "lostcoords/ui"` does the rest from the document, with no controller on
    # a row.
    def lc_list_motion(**options, &block)
      ListMotion.parse(options) => [ { as:, item: }, attributes ]
      tag.public_send(as, **lc_attributes({ data: { lc_list_motion: item.to_s } }, attributes), &block)
    end
  end
end
