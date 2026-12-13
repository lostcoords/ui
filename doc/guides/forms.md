# Forms

A kit form renders the kit's controls with their labels, hints and errors. Its options turn on behaviours that the kit runs with no controller of yours. This guide shows the code each one needs, and most of it is Rails: on TypeScript, each component's page has the same markup as TSX. Most behaviours talk to your server, and these docs are static pages: the live examples on the component pages can't save, and say so.

## The form builder

On Rails, `lc_form_with` is `form_with` with the kit's builder. `form.text_field`, `form.select`, `form.check_box` and the rest render kit controls, with the model's name, value and errors. `form.field` adds the label, hint and the attribute's errors around one (`as:` picks the control), and `form.submit` takes `variant:`.

TypeScript:

On TypeScript, `<LcFormWith>` takes `url`, `method` and the `authenticityToken` of your request. `<LcField>` adds the label, hint and errors around a control, which you name and fill yourself.

Rails:

```erb
<%= lc_form_with model: @project do |form| %>
  <%= form.error_summary %>
  <%= form.field :name, hint: "Shown to everyone in the group" %>
  <%= form.field :currency, as: :select, choices: Currency.codes %>
  <%= form.submit variant: :primary %>
<% end %>
```

TypeScript:

```tsx
<LcFormWith url="/projects" authenticityToken={token}>
  <LcErrorSummary errors={[["Name can't be blank", "name"]]} />
  <LcField id="name" label="Name" hint="Shown to everyone in the group" error={errors.name}>
    {(control) => <LcInput name="project[name]" value={project.name} {...control} />}
  </LcField>
  <LcButton type="submit" variant="primary">Save</LcButton>
</LcFormWith>
```

- **Errors**: A field's error is linked to its control with `aria-describedby` and starts with a hidden "Error: ". It is not a live region: `form.error_summary` is the one alert (below).
- **Disabled**: `disabled: true` is the native state. `aria: { disabled: true }` keeps the control focusable, for a Save button that explains itself; the kit greys it and blocks its click.
- **Inputs**: `lc_input(type:)` sets the keyboard, autocomplete and spelling defaults a type wants, and a date or time type takes a `Date` or `Time`. The [input page](https://ui.lostcoords.com/components/input) lists the options, such as `numeric:`, `format:` and `leading:`.
- **A value that opens a chooser**: `lc_select_trigger`: in an `lc_field` it is named by the field's label and its own value.

Rails:

## Live validation

Rails only

`validate: true` checks a field on the server when the person leaves it after a change. `validate: :input` checks while they type, once they pause for 400 ms (`data: { lc_validate_delay: 600 }` changes it). The form posts itself to its own action with an `X-Lc-Validate` header.

```erb
<%# app/views/projects/_form.html.erb %>
<%= lc_form_with model: @project, validate: true do |form| %>
  <%= form.error_summary %>
  <%= form.field :name %>
  <%= form.field :email, as: :email_field, hint: "Invoices go here." %>
  <%= form.submit %>
<% end %>
```

The action checks `lc_validating?` before it saves. It validates the records you pass it and returns true when the request only validates. Render the form again, as you do after a failed save. An update needs the same line: the form sends its `_method` too.

```ruby
class ProjectsController < ApplicationController
  def create
    @project = Project.new(project_params)
    return render :new, status: :unprocessable_content if lc_validating?(@project) || !@project.save

    redirect_to @project
  end

  def update
    @project = Project.find(params[:id])
    @project.assign_attributes(project_params)
    return render :edit, status: :unprocessable_content if lc_validating?(@project) || !@project.save

    redirect_to @project
  end
end
```

While a request validates, the form builder shows errors only on the touched fields: the ones the person has changed, and the ones that already showed an error. The others are still empty, not wrong. `lc_touched_fields` lists them, as the form names them (`"project[name]"`). The kit morphs only the changed fields from the answer and keeps every value, the focus and the caret. A new error is said once in a polite status region.

- **One at a time**: A form sends one validation at a time. What changes meanwhile goes in the next one. A real submit cancels the validation in flight.
- **No files**: A validation leaves out file fields. The file goes with the real submit.
- **Events**: Each request names the changed fields in `X-Lc-Validate` and every field changed so far in `X-Lc-Touched`. An error the answer makes appear is said once in a polite status region. The form has `data-lc-validating` while a request runs. It dispatches `lc-validate:start` with `{ names }` (cancel it to skip the request) and `lc-validate:end` with `{ names, success, response, error }`.
- **Turbo 8.0.18**: Live validation needs Turbo 8.0.18 or newer, which made `Turbo.morphElements` public. With an older Turbo the browser console says so and nothing is sent.
- **Saved by mistake**: An action that saves and redirects without checking `lc_validating?` logs an error in the console. Add the check before `save`.

TypeScript:

Live validation is Rails only.

## The error summary

`form.error_summary` (`<LcErrorSummary>`) lists the model's errors, each linked to its field, at the top of the form. Render it first. After a failed submit it is focused, so a screen reader reads it once. It is the form's only alert: each field's own error is linked to its control with `aria-describedby` and is not a live region.

With live validation, the summary drops each error that the next answer no longer lists, and goes when none is left. A new error shows at its field, not in the summary. While a request only validates, the summary lists only the touched fields' errors and those on `:base`. For errors outside a model, `lc_error_summary [["Name can't be blank", "project_name"]]` takes each message and the id of the control it links to.

Rails:

## Unsaved changes and drafts

Rails only

`warn_unsaved: true` asks before a person leaves a form with changes it hasn't saved. The browser asks before the page unloads, and `lc_confirm_dialog` asks before a Turbo visit, Back and Forward among them, so render that once in the layout. A string is your own question. `draft: true` keeps the changed values in the tab's `sessionStorage` and puts them back when the person comes back with Back, Forward or a reload. A fresh visit to the page drops the draft.

```erb
<%= lc_form_with model: @post, warn_unsaved: "Leave without saving your post?", draft: true do |form| %>
  <%= form.field :title %>
  <%= form.field :body, as: :text_area %>
  <%= form.submit %>
<% end %>
```

The controller needs nothing new. Redirect after a save: when Turbo reports the submit succeeded, the form stops asking and clears its draft. Render the form with `status: :unprocessable_content` after a failed save: a form rendered with the model's errors starts dirty, so the person is still asked before they leave.

- **State**: The form has `data-lc-dirty` while a value differs from the one it rendered with, and dispatches `lc-unsaved:change` with `{ dirty }`. A restored draft dispatches `lc-draft:restore` with `{ names }`.
- **Comboboxes and tags**: A combobox's choice and a tag input's tags live in hidden fields the kit owns, so they count: choosing or adding one marks the form dirty, and a draft puts the choice back with its label and the tags as chips.
- **Controls of your own**: A picker that keeps its value in hidden fields counts too when its root carries `data-lc-value` (the values it rendered, as a JSON array; each hidden input may carry `data-lc-label`, the text it shows): `form.hidden_field :currency, track: true` renders one. Write the field, then dispatch `change` from it; a draft puts the values back and dispatches `change`.
- **In a dialog**: In `lc_dialog` or `lc_sheet` the form also asks before the dialog closes with changes, however it closes ("Discard your changes?", or the string in `data-lc-warn-unsaved-discard`). A sheet dispatches a cancelable `lc-sheet:before-close` before every close, for code of your own. Discard puts the form back and closes it; a submit that closes it doesn't ask.
- **A GET submit**: A lookup button with `formmethod="get"` into a frame saves nothing: the changes still count and the draft stays.
- **Never kept**: Password and file fields are never kept in a draft. Other hidden fields, such as the CSRF token or `_method`, are never kept and don't count as changes.
- **Refreshes**: On a page that morphs, a `turbo_stream.refresh` keeps the form, so it doesn't ask; a link to the same page still does.
- **Known limits**: A link that navigates a Turbo frame doesn't ask. After Leave, the visit runs again as an advance, even when the link asked to replace.

TypeScript:

Unsaved changes and drafts is Rails only.

Rails:

## Saving as it changes

Rails only

`auto_submit: true` submits the form through Turbo as a field changes. Typing waits 300 ms after the last key (`auto_submit: 500` waits longer). A checkbox, radio or select sends at once. A send that failed doesn't count as sent: the same change made again goes. Because Turbo sends it, a failure reaches the request toasts (see the [Errors guide](https://ui.lostcoords.com/errors#failures)) and the form carries `data-lc-pending` while it saves, which the `in-lc-pending:` variant can show.

```erb
<%# app/views/settings/show.html.erb %>
<%= lc_form_with model: @settings, url: settings_path, method: :patch, auto_submit: true do |form| %>
  <%= form.field :display_name %>
  <%= form.switch :weekly_digest, label: "Weekly digest" %>
  <%= lc_text "Saving…", size: :small, tone: :muted, class: "invisible in-lc-pending:visible", aria: { hidden: true } %>
<% end %>
```

Redirect back to the same page after a save. With `turbo_refresh_method_tag :morph` and `turbo_refresh_scroll_tag :preserve` in the layout's `<head>`, Turbo morphs the page in place (see the [Turbo guide](https://ui.lostcoords.com/turbo#morphs)). The morph leaves the focused field alone, and every field changed since the last send, so the person can keep typing.

```ruby
class SettingsController < ApplicationController
  def update
    @settings = Current.user.settings
    if @settings.update(settings_params)
      # Back to the same page, which Turbo morphs in place (the Turbo guide's layout).
      redirect_to settings_path, status: :see_other
    else
      render :show, status: :unprocessable_content
    end
  end
end
```

`auto_submit: :change` sends a text field only once it changed, when it loses focus or on Enter, never while the person types, so a required field isn't saved half-typed or blank. `auto_submit: :connect` sends the form once as it arrives, as an action to resume after signing in, and not when Back brings the page back. A `change` event your script dispatches from a field of the form, such as a picker's hidden field, sends it too.

A POST, PATCH or DELETE form sends one request at a time: a change made while one is in flight waits for its answer, so answers can't arrive out of order. A GET form, such as a filter, sends at once, and Turbo drops the answer the next one replaces.

```erb
<%# A filter sends a GET as it changes and Turbo drops an answer the next one replaces. %>
<%= lc_form_with url: places_path, method: :get, auto_submit: true, data: { turbo_frame: "places", turbo_action: "advance" } do |form| %>
  <%= form.field :q, label: "Search", as: :search_field %>
<% end %>
<%= turbo_frame_tag "places" do %>
  <%= render @places %>
<% end %>
```

TypeScript:

Saving as it changes is Rails only.

Rails:

## Optimistic updates

Rails only

`optimistic:` sets attributes as the form submits, before the server answers. It takes `{ selector => { attribute => value } }`. `:scope` is the form, `":scope button"` is inside it, any other selector searches the page, and `nil` removes the attribute. A checkbox, radio or select the person changed already shows the change.

```erb
<%# app/views/notes/_note.html.erb %>
<%= tag.li id: dom_id(note), data: { archived: ("" if note.archived?) }, class: "data-archived:opacity-50" do %>
  <%= note.title %>
  <%= lc_form_with url: archive_note_path(note), method: :patch,
        optimistic: { "##{dom_id(note)}" => { "data-archived" => "" } } do %>
    <%= lc_button "Archive", type: :submit, variant: :secondary, size: :sm %>
  <% end %>
<% end %>
```

Answer as you would without it, and render the state the form set: here, `data-archived` on the archived note. Then nothing moves when the answer arrives. A morph keeps the attributes while the request runs, and a second submit waits.

```ruby
def archive
  @note = Note.find(params[:id])
  @note.update!(archived: true)
  redirect_to notes_path, status: :see_other
end
```

If the request fails (a 4xx or 5xx, or no answer), each attribute goes back to its old value, and so does each checkbox, radio, select, text, number or range field still as it was sent, to what the server last confirmed. A textarea and a password field keep what was typed. After a 5xx or no answer, Retry shows the change again and sends it. The form dispatches `lc-optimistic:reverted`, and unless you cancel it, the toast region says the change wasn't saved. When to update at once and when to wait is in the [Requests guide](https://ui.lostcoords.com/requests#at-once-or-wait).

TypeScript:

Optimistic updates is Rails only.

## A form in steps

`lc_form_steps` shows one fieldset at a time inside one form. Next checks the step's fields with the browser's own validation (`required`, `type`, `minlength`, `pattern`). Back keeps every value. The URL's hash names the step, so a reload opens on it.

```erb
<%= lc_form_with model: @signup do |form| %>
  <%= form.error_summary %>
  <%= lc_form_steps id: "signup", label: "Sign-up progress", submit: "Create account" do |steps| %>
    <%= steps.step "Account" do %>
      <%= form.field :email, as: :email_field, required: true %>
    <% end %>
    <%= steps.step "Profile" do %>
      <%= form.field :name, required: true %>
    <% end %>
  <% end %>
<% end %>
```

The controller is an ordinary create action. Every step is in the one form, so the server gets every field at once. When the save fails, render the form with `status: :unprocessable_content`: it opens on the first step with an invalid field. `step:` opens on another, by its index from 0. Without JavaScript it is one long form with every step showing.

A disabled step (`disabled: true` on `steps.step`) is passed over by Next, Back and the stepper; `skip_if:` takes a CSS selector and disables the step while it matches inside the form, so a step that doesn't apply neither stops Next nor submits its fields. `steps.echo "order[address]"` shows what a field holds, for a confirm step. A button marked `data-lc-step-enter` is what Enter in its step's fields presses, such as a postcode lookup. An input method's Enter, which confirms Japanese or Chinese text, is left alone.

## Combobox

`as: :combobox` suggests options as the person types. With `choices:` the browser filters them. With `src:` the field loads that URL into a Turbo frame, with the text in `q`, once typing pauses. The chosen value goes in a hidden input under the attribute's name.

```erb
<%= lc_form_with model: @visit do |form| %>
  <%# Choices filtered in the browser: %>
  <%= form.field :payer_id, as: :combobox, choices: @group.members.map { [ it.name, it.id ] } %>
  <%# Results from your server, as the person types. With src: pass the chosen [label, value]: %>
  <%= form.field :cafe_id, as: :combobox, src: search_cafes_path, value: [ @visit.cafe&.name, @visit.cafe_id ] %>
<% end %>
```

The search action answers with the options alone, without the layout. The combobox example on its component page loads one static page, so every query there lists the same cafes.

```ruby
# config/routes.rb: get "cafes/search", to: "cafes#search", as: :search_cafes
class CafesController < ApplicationController
  def search
    @cafes = Cafe.where("name LIKE ?", "%#{Cafe.sanitize_sql_like(params[:q].to_s)}%").limit(10)
    render layout: false
  end
end
```

```erb
<%# app/views/cafes/search.html.erb %>
<%= lc_combobox_results do %>
  <% @cafes.each do |cafe| %>
    <%= lc_combobox_option cafe.name, cafe.id, detail: cafe.area %>
  <% end %>
<% end %>
```

## Ratings and tags

`form.rating` is a fieldset of native radios, so it needs no script. `clearable: true` adds a choice of no stars, which submits `""`. `as: :tag_input` submits each tag as `review[tags][]`. Without JavaScript the tags are one text field separated by commas, which submits one value, so split what arrives.

```erb
<%= lc_form_with model: @review do |form| %>
  <%= form.rating :stars, clearable: true %>
  <%= form.field :tags, as: :tag_input, suggestions: Tag.names, max: 5 %>
  <%= form.submit %>
<% end %>
```

```ruby
# Without JavaScript the tags arrive as one value, "coffee, wifi": split each value.
def review_params
  params.expect(review: [ :stars, tags: [] ]).tap do |review|
    review[:tags] = Array(review[:tags]).flat_map { it.split(",") }.map(&:strip).compact_blank.uniq
  end
end
```

## Avatar upload

`form.avatar_upload` picks a photo, crops it to a square in the browser and puts the crop in the file input. The server gets a small WebP or JPEG with no EXIF data, so it needs no image processing to crop it. With `direct_upload: true`, Active Storage uploads the crop as the form submits. `remove:` names a checkbox attribute that asks the server to purge the photo.

```erb
<%= lc_form_with model: @user do |form| %>
  <%= form.avatar_upload :avatar, person: @user.name, remove: :remove_avatar, direct_upload: true %>
  <%= form.submit %>
<% end %>
```

```ruby
class User < ApplicationRecord
  has_one_attached :avatar
  attribute :remove_avatar, :boolean
  after_save { avatar.purge_later if remove_avatar }
end

# UsersController
def user_params = params.expect(user: [ :name, :avatar, :remove_avatar ])
```

Rails:

## How they combine

Rails only

Each option is a data attribute on the form, and each behaviour listens on the document, so one form can have several.

```erb
<%# Checked as the person goes, asked about before they leave, and kept through a reload. %>
<%= lc_form_with model: @project, validate: true, warn_unsaved: true, draft: true do |form| %>
  <%= form.error_summary %>
  <%= form.field :name %>
  <%= form.field :email, as: :email_field %>
  <%= form.submit %>
<% end %>

<%# Saved as it changes; the switch shows its new state at once and goes back if the save fails. %>
<%= lc_form_with model: @settings, url: settings_path, method: :patch, auto_submit: true, optimistic: {} do |form| %>
  <%= form.switch :weekly_digest, label: "Weekly digest" %>
<% end %>
```

- **Validation with unsaved changes**: A validation is not a save: the form stays dirty and the draft keeps its values. The morph keeps each field's initial value, which the unsaved check compares against.
- **Autosubmit with optimistic**: `optimistic: {}` sets no attributes, but a checkbox, radio, select, text, number or range field still shows its change at once and goes back if the save fails.
- **Autosubmit with validation**: Leave `validate:` off a form that saves itself. Each save already answers with the errors, through the 422 you render.
- **Steps with validation**: Next checks the step in the browser; live validation checks each field on the server as the person leaves it. A failed submit opens on the first invalid step.
- **Files**: Validation and drafts leave file fields out. A file goes only with the real submit.

TypeScript:

How they combine is Rails only.

Online: https://ui.lostcoords.com/forms
