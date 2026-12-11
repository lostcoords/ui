# Menus and popovers as an app renders them by default (config.lostcoords_ui.delegated_panels off):
# each host carries its lc-menu or lc-popover controller. The docs turn the setting on; this page,
# for the menu and popover specs, answers for itself.
class DefaultPanelsController < ApplicationController
  layout "example"

  helper do
    def lc_delegated_panels? = false
  end

  def show
  end
end
