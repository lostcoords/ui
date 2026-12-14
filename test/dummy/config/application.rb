ENV["BUNDLE_GEMFILE"] ||= File.expand_path("../../../Gemfile", __dir__)

require "bundler/setup"

require "rails"
require "active_model/railtie"
require "action_controller/railtie"
require "action_view/railtie"
require "rails/test_unit/railtie"

Bundler.require(*Rails.groups)
# The kit's own tooling, which the gem leaves out of an app's boot: the conformance cases and the
# TypeScript generator read spec/cases, which only this repository has.
require "lostcoords/ui/typescript"

module Dummy
  class Application < Rails::Application
    config.load_defaults Rails::VERSION::STRING.to_f
    config.eager_load = false
    config.i18n.available_locales = %i[en es ja]
  end
end
