module Lostcoords::Ui
  module DescriptionList
    extend Component
    component classes: %w[lc-description-list], slots: %w[description-list description-list-detail description-list-item description-list-term]
    element :dl
    argument :term, "The term", only: :item
    argument :detail, "Its detail; or pass a block", only: :item
  end

  module DescriptionListHelper
    # Terms and their details. It yields a builder: `list.item "Owner", "Ada"` or
    # `list.item("Owner") { … }` adds a row. A row stacks while the list is narrow and sits in two
    # columns once the list itself is wide enough, wherever it is on the page.
    def lc_description_list(**options, &block)
      DescriptionList.parse(options) => [ _, attributes ]
      tag.dl(**lc_attributes({ class: "lc-description-list", data: { slot: "description-list" } }, attributes)) do
        capture(Parts::DescriptionList.new(self), &block) if block
      end
    end
  end
end
