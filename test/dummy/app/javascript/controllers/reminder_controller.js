import { Controller } from "@hotwired/stimulus"

// This demo previews the fields a server would receive. Only schedule a reminder if daily is set.
export default class extends Controller {
  static targets = ["schedule", "summary"]

  connect() {
    this.preview()
  }

  reset(event) {
    // A native reset button can run microtasks before the browser restores default values.
    setTimeout(() => {
      if (!event.defaultPrevented && this.element.isConnected) this.preview()
    })
  }

  preview() {
    const { daily, time } = this.element.elements
    time.disabled = !daily.checked
    this.scheduleTarget.hidden = !daily.checked
    this.summaryTarget.textContent = daily.checked
      ? time.value
        ? `Remind me at ${time.value}`
        : "Choose a time"
      : "Daily reminder off"
  }

  save(event) {
    event.preventDefault()
    const fields = new FormData(this.element)
    this.summaryTarget.textContent = fields.has("daily")
      ? `Saved reminder for ${fields.get("time")}`
      : "Saved with reminders off"
  }
}
