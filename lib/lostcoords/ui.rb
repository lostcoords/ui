require "rails"
require "rails/engine"
require "action_view"
require "active_support/core_ext/hash"
require "active_support/core_ext/object/blank"
require "tailwind_merge"
require "lostcoords/ui/version"
require "lostcoords/ui/browsers"
require "lostcoords/ui/allow"
require "lostcoords/ui/engine"
require "lostcoords/ui/icons"
require "lostcoords/ui/emoji_catalog"
require "lostcoords/ui/spec"
require "lostcoords/ui/cases"
require "lostcoords/ui/typescript"
require "lostcoords/ui/component"
require "lostcoords/ui/contract"
require "lostcoords/ui/module_graph"
require "lostcoords/ui/features"
require "lostcoords/ui/host_loaders"
require "lostcoords/ui/parts"
require "lostcoords/ui/helpers"
require "lostcoords/ui/ejected"
require "lostcoords/ui/form_builder"
require "lostcoords/ui/turbo_streams"
require "lostcoords/ui/validation"
require "lostcoords/ui/requests"
require "lostcoords/ui/request_failures"
require "lostcoords/ui/saves_once"

module Lostcoords::Ui
  # The controllers the kit ships, as { "lc-carousel" => "controllers/lc_carousel_controller.js" }: the
  # identifier and the logical path the asset pipeline serves it under, for `asset_path`, a script
  # that lists them or a loader table. Read this, not the gem's files on disk.
  def self.controllers = HostLoaders.controllers.to_h { [ HostLoaders.identifier(it), "controllers/#{it}.js" ] }

  # Whether a check that costs a lookup per render is skipped: in production.
  def self.quiet? = !defined?(Rails) || Rails.env.production?

  # Logs a mistake the kit can see at render time and cannot raise for, once per message. Nothing
  # in production.
  def self.misuse(message)
    return if quiet?

    @misused ||= Set.new
    Rails.logger.warn("lostcoords-ui: #{message}") if @misused.add?(message)
  end
end
