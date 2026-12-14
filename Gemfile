source "https://rubygems.org"

gemspec

gem "importmap-rails", ">= 2.0"
gem "propshaft"
gem "puma"
gem "stimulus-rails"
gem "tailwindcss-rails", "~> 4.4"
gem "turbo-rails"

# Static export of the docs app (test/dummy) to docs/
gem "kiln", "~> 0.5.0"

group :development, :test do
  gem "bundler-audit", require: false
  gem "rubocop-rails-omakase", require: false
end

# The Capybara variant of the work budgets (lostcoords/ui/test/work_assertions), which
# test/browser/work_budget.spec.js runs against the docs export.
group :test do
  # COVERAGE=1 bin/test: Ruby line and branch coverage (test/test_helper.rb)
  gem "simplecov", require: false
  gem "playwright-ruby-client", "~> 1.64", require: false
  # The receipts table of Lostcoords::Ui::SavesOnce and the asset-pipeline integration test.
  gem "activerecord", require: false
  gem "activestorage", require: false
  gem "sqlite3", require: false
end
