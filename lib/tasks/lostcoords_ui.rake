namespace :lostcoords_ui do
  desc "Write Tailwind imports for the configured components, common controls and optional document styles"
  task components: :environment do
    require "lostcoords/ui/stylesheets"

    Lostcoords::Ui::Stylesheets.write(Rails.root, Rails.application.config.lostcoords_ui.components)
  end

  desc "List the kit's helpers the app's source calls, for config.lostcoords_ui.components"
  task used_components: :environment do
    require "lostcoords/ui/stylesheets"

    puts "config.lostcoords_ui.components = %i[#{Lostcoords::Ui::Stylesheets.used_helpers(Rails.root).join(' ')}]"
  end

  task :fix, [ :rule ] do
    abort "lostcoords_ui:fix was removed in 0.30.0. Apps choose their own spacing. Please remove this task from your scripts."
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

# Before Tailwind builds or watches, in any order with tailwindcss-rails' own engines entry.
task "tailwindcss:build" => "lostcoords_ui:components"
task "tailwindcss:watch" => "lostcoords_ui:components"
