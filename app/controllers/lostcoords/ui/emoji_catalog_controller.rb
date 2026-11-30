module Lostcoords::Ui
  # Serves the emoji picker's catalog: every emoji as an option, grouped by category. The picker
  # fetches it once someone reaches for it. The URL names the locale and the catalog's version, so
  # the response never changes and is cached for good.
  class EmojiCatalogController < ActionController::Base
    def show
      locale = I18n.available_locales.map(&:to_s).include?(params[:locale]) ? params[:locale] : I18n.default_locale
      return head :not_found unless params[:version] == EmojiCatalog.version(locale)

      expires_in 1.year, public: true, immutable: true
      I18n.with_locale(locale) { render layout: false, formats: :html }
    end
  end
end
