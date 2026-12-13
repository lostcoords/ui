# The code on the forms guide: each feature's view, and the controller code it needs.
module DocsForms
  BUILDER = <<~ERB.strip.freeze
    <%= lc_form_with model: @project do |form| %>
      <%= form.error_summary %>
      <%= form.field :name, hint: "Shown to everyone in the group" %>
      <%= form.field :currency, as: :select, choices: Currency.codes %>
      <%= form.submit variant: :primary %>
    <% end %>
  ERB

  BUILDER_TSX = <<~TSX.strip.freeze
    <LcFormWith url="/projects" authenticityToken={token}>
      <LcErrorSummary errors={[["Name can't be blank", "name"]]} />
      <LcField id="name" label="Name" hint="Shown to everyone in the group" error={errors.name}>
        {(control) => <LcInput name="project[name]" value={project.name} {...control} />}
      </LcField>
      <LcButton type="submit" variant="primary">Save</LcButton>
    </LcFormWith>
  TSX

  VALIDATE_FORM = <<~ERB.strip.freeze
    <%# app/views/projects/_form.html.erb %>
    <%= lc_form_with model: @project, validate: true do |form| %>
      <%= form.error_summary %>
      <%= form.field :name %>
      <%= form.field :email, as: :email_field, hint: "Invoices go here." %>
      <%= form.submit %>
    <% end %>
  ERB

  VALIDATE_CONTROLLER = <<~RUBY.strip.freeze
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
  RUBY

  UNSAVED = <<~ERB.strip.freeze
    <%= lc_form_with model: @post, warn_unsaved: "Leave without saving your post?", draft: true do |form| %>
      <%= form.field :title %>
      <%= form.field :body, as: :text_area %>
      <%= form.submit %>
    <% end %>
  ERB

  AUTO_SUBMIT = <<~ERB.strip.freeze
    <%# app/views/settings/show.html.erb %>
    <%= lc_form_with model: @settings, url: settings_path, method: :patch, auto_submit: true do |form| %>
      <%= form.field :display_name %>
      <%= form.switch :weekly_digest, label: "Weekly digest" %>
      <%= lc_text "Saving…", size: :small, tone: :muted, class: "invisible in-lc-pending:visible", aria: { hidden: true } %>
    <% end %>
  ERB

  AUTO_SUBMIT_CONTROLLER = <<~RUBY.strip.freeze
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
  RUBY

  FILTER = <<~ERB.strip.freeze
    <%# A filter sends a GET as it changes and Turbo drops an answer the next one replaces. %>
    <%= lc_form_with url: places_path, method: :get, auto_submit: true, data: { turbo_frame: "places", turbo_action: "advance" } do |form| %>
      <%= form.field :q, label: "Search", as: :search_field %>
    <% end %>
    <%= turbo_frame_tag "places" do %>
      <%= render @places %>
    <% end %>
  ERB

  OPTIMISTIC = <<~ERB.strip.freeze
    <%# app/views/notes/_note.html.erb %>
    <%= tag.li id: dom_id(note), data: { archived: ("" if note.archived?) }, class: "data-archived:opacity-50" do %>
      <%= note.title %>
      <%= lc_form_with url: archive_note_path(note), method: :patch,
            optimistic: { "#\#{dom_id(note)}" => { "data-archived" => "" } } do %>
        <%= lc_button "Archive", type: :submit, variant: :secondary, size: :sm %>
      <% end %>
    <% end %>
  ERB

  OPTIMISTIC_CONTROLLER = <<~RUBY.strip.freeze
    def archive
      @note = Note.find(params[:id])
      @note.update!(archived: true)
      redirect_to notes_path, status: :see_other
    end
  RUBY

  STEPS = <<~ERB.strip.freeze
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
  ERB

  COMBOBOX = <<~ERB.strip.freeze
    <%= lc_form_with model: @visit do |form| %>
      <%# Choices filtered in the browser: %>
      <%= form.field :payer_id, as: :combobox, choices: @group.members.map { [ it.name, it.id ] } %>
      <%# Results from your server, as the person types. With src: pass the chosen [label, value]: %>
      <%= form.field :cafe_id, as: :combobox, src: search_cafes_path, value: [ @visit.cafe&.name, @visit.cafe_id ] %>
    <% end %>
  ERB

  COMBOBOX_CONTROLLER = <<~RUBY.strip.freeze
    # config/routes.rb: get "cafes/search", to: "cafes#search", as: :search_cafes
    class CafesController < ApplicationController
      def search
        @cafes = Cafe.where("name LIKE ?", "%\#{Cafe.sanitize_sql_like(params[:q].to_s)}%").limit(10)
        render layout: false
      end
    end
  RUBY

  COMBOBOX_RESULTS = <<~ERB.strip.freeze
    <%# app/views/cafes/search.html.erb %>
    <%= lc_combobox_results do %>
      <% @cafes.each do |cafe| %>
        <%= lc_combobox_option cafe.name, cafe.id, detail: cafe.area %>
      <% end %>
    <% end %>
  ERB

  CHOICES = <<~ERB.strip.freeze
    <%= lc_form_with model: @review do |form| %>
      <%= form.rating :stars, clearable: true %>
      <%= form.field :tags, as: :tag_input, suggestions: Tag.names, max: 5 %>
      <%= form.submit %>
    <% end %>
  ERB

  CHOICES_PARAMS = <<~RUBY.strip.freeze
    # Without JavaScript the tags arrive as one value, "coffee, wifi": split each value.
    def review_params
      params.expect(review: [ :stars, tags: [] ]).tap do |review|
        review[:tags] = Array(review[:tags]).flat_map { it.split(",") }.map(&:strip).compact_blank.uniq
      end
    end
  RUBY

  AVATAR = <<~ERB.strip.freeze
    <%= lc_form_with model: @user do |form| %>
      <%= form.avatar_upload :avatar, person: @user.name, remove: :remove_avatar, direct_upload: true %>
      <%= form.submit %>
    <% end %>
  ERB

  AVATAR_MODEL = <<~RUBY.strip.freeze
    class User < ApplicationRecord
      has_one_attached :avatar
      attribute :remove_avatar, :boolean
      after_save { avatar.purge_later if remove_avatar }
    end

    # UsersController
    def user_params = params.expect(user: [ :name, :avatar, :remove_avatar ])
  RUBY

  COMBINED = <<~ERB.strip.freeze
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
  ERB

  # The TypeScript spellings of what follows, for htmx: a form sends itself through its hx-* attributes.
  # packages/ui/jsx/docs_examples.test.tsx renders each (bin/docs-examples) and holds it to the
  # attributes TSX_CHECKS names, so a prop that stops writing its data attribute fails the docs.
  VALIDATE_TSX = <<~TSX.strip.freeze
    <LcFormWith url="/projects" validate html={{ "hx-post": "/projects", "hx-target": "#project" }}>
      <LcField id="name" label="Name">
        {(control) => <LcInput name="project[name]" {...control} />}
      </LcField>
      <LcField id="email" label="Email" hint="Invoices go here.">
        {(control) => <LcInput type="email" name="project[email]" {...control} />}
      </LcField>
      <LcButton type="submit">Create project</LcButton>
    </LcFormWith>
  TSX

  VALIDATE_HANDLER_TS = <<~TSX.strip.freeze
    // A request that only validates renders the form again with the touched fields' errors, and saves nothing.
    export async function createProject(request: Request) {
      const project = Object.fromEntries(await request.formData())
      const errors = check(project)
      const touched = ["X-Lc-Validate", "X-Lc-Touched"]
        .flatMap((header) => request.headers.get(header)?.split(" ") ?? [])
        .map(decodeURIComponent)
      if (request.headers.has("X-Lc-Validate"))
        return page(<ProjectForm project={project} errors={only(errors, touched)} />, 422)
      if (errors) return page(<ProjectForm project={project} errors={errors} />, 422)
      return redirect(await save(project))
    }
  TSX

  UNSAVED_TSX = <<~TSX.strip.freeze
    <LcFormWith
      url="/posts"
      warnUnsaved="Leave without saving your post?"
      draft
      html={{ "hx-post": "/posts", "hx-target": "#post" }}
    >
      <LcField id="title" label="Title">
        {(control) => <LcInput name="post[title]" {...control} />}
      </LcField>
      <LcField id="body" label="Body">
        {(control) => <LcTextarea name="post[body]" {...control} />}
      </LcField>
      <LcButton type="submit">Save</LcButton>
    </LcFormWith>
    <LcConfirmDialog />
  TSX

  AUTO_SUBMIT_TSX = <<~TSX.strip.freeze
    <LcFormWith
      url="/settings"
      method="patch"
      autoSubmit
      html={{ "hx-patch": "/settings", "hx-swap": "none" }}
    >
      <LcField id="display-name" label="Display name">
        {(control) => <LcInput name="settings[display_name]" {...control} />}
      </LcField>
      <LcSwitch name="settings[weekly_digest]" label="Weekly digest" />
      <LcText size="small" tone="muted" class="invisible in-lc-pending:visible" aria-hidden="true">
        Saving…
      </LcText>
    </LcFormWith>
  TSX

  FILTER_TSX = <<~TSX.strip.freeze
    <LcFormWith
      url="/places"
      method="get"
      autoSubmit
      html={{ "hx-get": "/places", "hx-target": "#places", "hx-push-url": "true" }}
    >
      <LcField id="q" label="Search">
        {(control) => <LcInput type="search" name="q" {...control} />}
      </LcField>
    </LcFormWith>
    <div id="places" />
  TSX

  OPTIMISTIC_TSX = <<~TSX.strip.freeze
    <li id="note-3" class="data-archived:opacity-50">
      Q3 planning notes
      <LcFormWith
        url="/notes/3/archive"
        method="patch"
        optimistic={{ "#note-3": { "data-archived": "" } }}
        html={{ "hx-patch": "/notes/3/archive", "hx-target": "#notes" }}
      >
        <LcButton type="submit" variant="secondary" size="sm">Archive</LcButton>
      </LcFormWith>
    </li>
  TSX

  COMBINED_TSX = <<~TSX.strip.freeze
    <LcFormWith url="/projects" validate warnUnsaved draft html={{ "hx-post": "/projects" }}>
      <LcField id="name" label="Name">
        {(control) => <LcInput name="project[name]" {...control} />}
      </LcField>
      <LcButton type="submit">Save</LcButton>
    </LcFormWith>
    <LcFormWith
      url="/settings"
      method="patch"
      autoSubmit
      optimistic={{}}
      html={{ "hx-patch": "/settings", "hx-swap": "none" }}
    >
      <LcSwitch name="settings[weekly_digest]" label="Weekly digest" />
    </LcFormWith>
  TSX

  # What each TSX example must write, by the id of its code block.
  TSX_CHECKS = {
    "forms-validate-form" => [ VALIDATE_TSX, %w[data-lc-validate hx-post] ],
    "forms-unsaved" => [ UNSAVED_TSX, %w[data-lc-warn-unsaved data-lc-draft slot="confirm-dialog"] ],
    "forms-auto-submit" => [ AUTO_SUBMIT_TSX, %w[data-lc-autosubmit hx-patch] ],
    "forms-filter" => [ FILTER_TSX, %w[data-lc-autosubmit hx-get] ],
    "forms-optimistic" => [ OPTIMISTIC_TSX, %w[data-lc-optimistic hx-patch] ],
    "forms-combined" => [ COMBINED_TSX, %w[data-lc-validate data-lc-draft data-lc-optimistic] ]
  }.freeze
end
