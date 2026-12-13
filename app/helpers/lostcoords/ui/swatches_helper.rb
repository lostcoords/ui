module Lostcoords::Ui
  module Swatches
    extend Component
  end

  module SwatchesHelper
    # A group of colours to pick one from: round swatches that are native radios, named by their
    # colours' names, with the chosen one ringed and the focused one outlined. avatar_upload: inside
    # an lc_avatar_upload fills its avatar with the chosen colour, and inks: gives a light colour the
    # ink its initials need.
    #
    #   <%= lc_swatches label: "Avatar colour", name: "user[avatar_color]", value: "#1f3a5f",
    #         colors: { "Navy" => "#1f3a5f", "Sand" => "#d4a574" }, inks: { "Sand" => "#3b2a1a" }, avatar_upload: true %>
    def lc_swatches(**options)
      Swatches.parse(options) => [ { label:, name:, colors:, value:, inks:, avatar_upload: }, attributes ]
      lc_label!(label, :label)

      items = colors.map do |title, color|
        input = tag.input(type: "radio", name: name, value: color, checked: (color == value), class: "lc-sr-only", aria: { label: title },
          data: { lc_avatar_ink: inks[title], action: ("lc-avatar-upload#color" if avatar_upload) })
        tag.label(input, class: "lc-swatch", title: title, style: "--_lc-swatch-color: #{color}", data: { slot: "swatch" })
      end
      tag.div(safe_join(items), **lc_attributes({ class: "lc-swatches", role: "radiogroup", aria: { label: label }, data: { slot: "swatches" } }, attributes))
    end
  end
end
