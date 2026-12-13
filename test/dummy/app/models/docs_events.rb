# The events guide: every event the kit dispatches, from the `event` lines of the components
# (Lostcoords::Ui::Component), and the code on the page.
module DocsEvents
  # What a component's events are called where its module's name says too little.
  TITLES = { "Foundations" => "Select and modals", "Panel" => "Panels", "Form" => "Forms", "InView" => "Reveal on scroll", "Stepper" => "Form steps", "Toast" => "Toasts and failed requests", "Theme" => "Theme" }.freeze

  Group = Data.define(:id, :title, :helper, :events)

  # The components that dispatch events, in the order of their names.
  def self.groups
    Lostcoords::Ui::Component.all.select { it.events.any? }.map do |component|
      module_name = component.name.demodulize
      Group.new(module_name.underscore.dasherize, TITLES.fetch(module_name) { module_name.titleize }, component.helpers.first, component.events.sort_by(&:name))
    end.sort_by(&:title)
  end

  # The Markdown and the page print a bubbling or cancelling flag as one word.
  def self.yes(flag) = flag ? "yes" : "no"

  STIMULUS = <<~ERB.strip
    <%= lc_form_with model: @filter, data: { controller: "filters", action: "lc-combobox:change->filters#apply" } do |form| %>
      <%= form.lc_combobox :city, src: cities_path %>
    <% end %>
  ERB

  STIMULUS_CONTROLLER = <<~JS.strip
    import { Controller } from "@hotwired/stimulus"

    export default class extends Controller {
      // The combobox's field holds the new value already: submit the form that holds it.
      apply(event) {
        this.element.requestSubmit()
      }
    }
  JS

  HTMX = <<~ERB.strip
    <%= lc_form_with model: @filter, "hx-get": cities_path, "hx-trigger": "lc-combobox:change", "hx-target": "#results" do |form| %>
      <%= form.lc_combobox :city, src: cities_path %>
    <% end %>
  ERB

  HTMX_TSX = <<~TSX.strip
    <form hx-get="/cities" hx-trigger="lc-combobox:change" hx-target="#results">
      <LcCombobox id="city" name="city" src="/cities" />
    </form>
  TSX

  LISTEN = <<~JS.strip
    // The kit's events bubble unless the table says no, so one listener on the document hears them all.
    document.addEventListener("lc-tabs:change", (event) => {
      console.log(event.detail.value)
    })

    // A cancelable event waits for its listeners, then does what it was about to do unless one cancels it.
    document.addEventListener("lc-sheet:before-close", (event) => {
      if (hasUnsavedWork()) event.preventDefault()
    })
  JS
end
