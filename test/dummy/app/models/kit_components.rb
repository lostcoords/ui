module KitComponents
  def self.all
    KitBuilders.definitions.select(&:component?)
  end

  def self.markdown
    all.map { |component| "- `#{component.signature}`" }.join("\n")
  end
end
