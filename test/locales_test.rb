require "test_helper"

module Lostcoords::Ui
  class LocalesTest < ActiveSupport::TestCase
    ROOT = File.expand_path("..", __dir__)
    LOCALES = Dir[File.join(ROOT, "config/locales/*.yml")].sort.to_h do |path|
      locale, translations = YAML.load_file(path).first
      [ locale, translations ]
    end.freeze
    SOURCES = Dir[File.join(ROOT, "{app,lib}/**/*.{rb,erb}")].sort.freeze
    # A key with an interpolated segment, such as "lostcoords.ui.pager.#{direction}", is not a literal.
    LITERAL_KEY = /\blc_t\(\s*(["'])([^"'#]+)\1/

    test "every locale file has the same keys" do
      assert_operator LOCALES.size, :>=, 2, "expected several locale files in config/locales"
      reference = keys(LOCALES.fetch("en"))
      LOCALES.each do |locale, translations|
        assert_empty reference - keys(translations), "#{locale}.yml misses keys en.yml has"
        assert_empty keys(translations) - reference, "#{locale}.yml has keys en.yml does not"
      end
    end

    test "every literal lc_t key in app and lib exists in en.yml" do
      english = keys(LOCALES.fetch("en"))
      literals = SOURCES.flat_map { |path| File.read(path).scan(LITERAL_KEY).map(&:last) }.uniq
      assert_not_empty literals, "found no lc_t call to check"
      missing = literals.reject { |key| english.any? { |known| known == key || known.start_with?("#{key}.") } }
      assert_empty missing, "lc_t keys missing from config/locales/en.yml"
    end

    private
      def keys(translations, prefix = nil)
        translations.flat_map do |key, value|
          path = [ prefix, key ].compact.join(".")
          value.is_a?(Hash) ? keys(value, path) : [ path ]
        end.sort
      end
  end
end
