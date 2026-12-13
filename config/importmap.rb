# Helpers are pinned as lostcoords/ui/helpers/* (the files are packages/ui/js/helpers/*). Controllers are pinned under the host's controllers/* key,
# so lazyLoadControllersFrom("controllers", application) registers them as lc-* identifiers. A host file
# with the same name, such as app/javascript/controllers/lc_sheet_controller.js, replaces the gem's.
#
# Each module is pinned by name, not with pin_all_from: importmap lays every pin_all_from directory
# over the plain pins, wherever they are drawn, so a host's own `pin` of one of these names (its
# preload: or its to:) would be ignored. The host's map is drawn after this one, so its pin wins.
scripts = Lostcoords::Ui::Engine.root.join("packages/ui/js")
pin "lostcoords/ui", to: "index.js", preload: false
scripts.glob("controllers/**/*.js").sort.each do |file|
  pin "controllers/#{file.relative_path_from(scripts.join('controllers')).sub_ext('')}", to: file.relative_path_from(scripts).to_s, preload: false
end
# The htmx host and its loaders are the npm package's (`@lostcoords/ui/hosts/htmx`): a Rails app runs on
# Turbo, so they are not pinned.
htmx_only = %w[helpers/hosts/htmx.js helpers/hosts/controllers.js helpers/hosts/loaders.js]
scripts.glob("helpers/**/*.js").sort.each do |file|
  next if htmx_only.include?(file.relative_path_from(scripts).to_s)

  pin "lostcoords/ui/#{file.relative_path_from(scripts).sub_ext('')}", to: file.relative_path_from(scripts).to_s, preload: false
end
