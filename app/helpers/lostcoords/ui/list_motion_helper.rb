module Lostcoords::Ui
  module ListMotion
    extend Component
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
