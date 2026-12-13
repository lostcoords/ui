# The rules page: packages/ui/rules.json, the one source of every word the AGENTS blocks and the README also use.
module DocsRules
  Rule = Data.define(:id, :title, :text, :guide_title, :guide_path, :rails, :typescript, :checks)

  CHECK_NAMES = { "assert_lc_views" => "assert_lc_views", "lc-check" => "bunx lc-check", "assert_lc_contract" => "assert_lc_contract", "assert_lc_stylesheet" => "assert_lc_stylesheet", "assert_lc_motion" => "assert_lc_motion", "assert_lc_page" => "assert_lc_page" }.freeze

  def self.all
    JSON.parse(File.read(Rails.root.join("../../packages/ui/rules.json")))["rules"].map do |rule|
      guide = rule.fetch("guide")
      path = guide["href"].start_with?("#") ? "/theming#styling" : "/#{guide["href"]}"
      Rule.new(rule["id"], rule["title"], rule["text"], guide["title"], path,
        rule.dig("rails", "text"), rule.dig("typescript", "text"), rule.fetch("checks", {}))
    end
  end

  # Backticked text as <code>, the rest escaped.
  def self.inline(text)
    ERB::Util.html_escape(text.to_s).gsub(/`([^`]+)`/) { "<code>#{$1}</code>" }.html_safe
  end
end
