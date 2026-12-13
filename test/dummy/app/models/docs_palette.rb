module DocsPalette
  Palette = Data.define(:id, :name, :number, :colors)

  ALL = [
    Palette.new(id: "original", name: "Default", number: nil, colors: []),
    Palette.new(id: "ivory-blue", name: "Ivory & blue", number: 126, colors: [ "Ivory Buff", "Yellow Ocher", "Deep Lyons Blue" ]),
    Palette.new(id: "coral-green", name: "Coral & green", number: 166, colors: [ "Grenadine Pink", "Naples Yellow", "Deep Slate Green" ]),
    Palette.new(id: "rose", name: "Rose & garnet", number: 273, colors: [ "Hermosa Pink", "Pansy Purple", "Sudan Brown", "Neutral Gray" ]),
    Palette.new(id: "earth", name: "Earth & ink", number: 343, colors: [ "Burnt Sienna", "Ivory Buff", "Deep Grayish Olive", "Vandar Poel's Blue" ]),
    Palette.new(id: "olive", name: "Olive & violet", number: 348, colors: [ "Olive Buff", "Cossack Green", "Deep Slate Olive", "Cotinga Purple" ])
  ].freeze

  STYLESHEET = Rails.root.join("app/assets/tailwind/application.css")

  # The rules every palette shares: they turn its colours into the theme. Read from the docs' stylesheet.
  def self.shared_css
    [ block(%(:root[data-palette])), block(%(:root[data-palette][data-theme="dark"])) ].join("\n\n")
  end

  # One palette's colours and the roles it gives them, as the docs' stylesheet defines them.
  def self.css(palette)
    colors = STYLESHEET.read.scan(/^  --palette-#{Regexp.escape(palette.id)}-\d+: .*;$/)
    roles = block(%(:root[data-palette="#{palette.id}"])).lines[1..-2].map(&:chomp)
    ([ %(:root[data-palette="#{palette.id}"] {) ] + colors + roles + [ "}" ]).join("\n")
  end

  def self.block(selector)
    STYLESHEET.read[/^#{Regexp.escape(selector)} \{\n.*?^\}/m] || raise("#{selector} is not in #{STYLESHEET}")
  end
  private_class_method :block
end
