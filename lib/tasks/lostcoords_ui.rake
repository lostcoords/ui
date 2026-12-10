namespace :lostcoords_ui do
  desc "Find the rules in the app's stylesheet that make Chromium restyle the page (STYLESHEET=path reads a built one)"
  task check_stylesheet: :environment do
    require "lostcoords/ui/stylesheet_check"

    findings = Lostcoords::Ui::StylesheetCheck.for_app(root: Rails.root, path: ENV["STYLESHEET"].presence, allow: Rails.application.config.lostcoords_ui.stylesheet_allow).findings
    abort findings.join("\n") if findings.any?

    puts "Every rule gives Chromium a key, and none restyles the whole page."
  rescue Lostcoords::Ui::StylesheetCheck::Error => error
    abort error.message
  end
end
