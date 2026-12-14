namespace :lostcoords_ui do
  desc "Write app/assets/builds/tailwind/lostcoords_ui_components.css from config.lostcoords_ui.components"
  task components: :environment do
    require "lostcoords/ui/stylesheets"

    Lostcoords::Ui::Stylesheets.write(Rails.root, Rails.application.config.lostcoords_ui.components)
  end

  desc "List the kit's helpers the app's source calls, for config.lostcoords_ui.components"
  task used_components: :environment do
    require "lostcoords/ui/stylesheets"

    puts "config.lostcoords_ui.components = %i[#{Lostcoords::Ui::Stylesheets.used_helpers(Rails.root).join(' ')}]"
  end

  desc "Apply what a ViewCheck finding prints as its replacement (rule: spacing_step); a dry run unless WRITE=1"
  task :fix, [ :rule ] => :environment do |_task, args|
    require "lostcoords/ui/view_fix"

    abort Lostcoords::Ui::ViewFix::USAGE unless Lostcoords::Ui::ViewFix.run(Rails.root, args[:rule], write: ENV["WRITE"] == "1")
  end

  desc "Find the rules in the app's stylesheet that make Chromium restyle the page (STYLESHEET=path reads a built one)"
  task check_stylesheet: :environment do
    require "lostcoords/ui/stylesheet_check"

    findings = Lostcoords::Ui::StylesheetCheck.for_app(root: Rails.root, path: ENV["STYLESHEET"].presence).findings
    abort findings.join("\n") if findings.any?

    puts "Every rule gives Chromium a key, and none restyles the whole page."
  rescue Lostcoords::Ui::StylesheetCheck::Error => error
    abort error.message
  end

  desc "Find the motion in the app's stylesheet that breaks the Motion guide (STYLESHEET=path reads a built one)"
  task check_motion: :environment do
    require "lostcoords/ui/motion_check"

    findings = Lostcoords::Ui::MotionCheck.for_app(root: Rails.root, path: ENV["STYLESHEET"].presence).findings
    abort findings.join("\n") if findings.any?

    puts "No motion breaks the Motion guide."
  rescue Lostcoords::Ui::StylesheetCheck::Error => error
    abort error.message
  end
end

# Before Tailwind builds or watches, in any order with tailwindcss-rails' own engines entry: an app
# that imports only its components' stylesheets imports this file.
task "tailwindcss:build" => "lostcoords_ui:components"
task "tailwindcss:watch" => "lostcoords_ui:components"
