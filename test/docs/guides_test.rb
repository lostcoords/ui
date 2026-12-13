require "test_helper"
require "lostcoords/ui/test/contract_assertions"
require "rake"

# The Fast pages, Motion, Forms, Requests, Turbo and Testing guides: each page renders in the docs, and the code on it
# runs against the kit. A view sample renders with stand-ins for the app's models and routes.
class GuidesTest < ActionDispatch::IntegrationTest
  GUIDES = { "/fast-pages" => "Fast pages", "/motion" => "Motion", "/errors" => "Errors", "/events" => "Events", "/forms" => "Forms", "/requests" => "Requests", "/turbo" => "Turbo and Stimulus", "/htmx" => "TypeScript and htmx", "/testing" => "Testing your app" }.freeze

  # The app's models, as each sample uses them.
  def self.model(name, *attributes, &block)
    Class.new do
      include ActiveModel::Model
      include ActiveModel::Attributes
      attributes.each { attribute it }
      define_singleton_method(:name) { name }
      class_eval(&block) if block
    end
  end

  Post = model("Post", :title, :body)
  Settings = model("Settings", :display_name, :weekly_digest)
  Signup = model("Signup", :email, :name)
  Visit = model("Visit", :payer_id, :cafe_id) { def cafe = nil }
  Review = model("Review", :stars, :tags)
  User = model("User", :name, :avatar, :remove_avatar)
  Comment = model("Comment", :body)
  Note = model("Note", :id, :title, :archived) { def archived? = archived; def persisted? = true }
  Expense = model("Expense", :id, :title) { def persisted? = true }
  Project = model("Project", :name, :currency)
  Member = Data.define(:id, :name)
  Pagy = Data.define(:page, :next) { def page_url(_) = "/places?page=#{self.next}" }

  ROUTES = %i[
    posts_path settings_path places_path archive_note_path signups_path visits_path search_cafes_path reviews_path users_path
    schedule_path comments_path expense_restoration_path edit_settings_path activity_path build_path queue_path project_path
    rails_direct_uploads_url import_path projects_path
  ].freeze

  test "each guide renders, linked from the sidebar, with a section for each entry in its contents" do
    GUIDES.each do |path, title|
      get path

      assert_response :success
      assert_select "h1", title
      assert_select %(nav[aria-label="Documentation"] a[href="#{path}"][aria-current="page"])
      anchors = css_select(%(nav[aria-label="On this page"] a)).map { |link| link["href"].delete_prefix("#") }
      assert_operator anchors.size, :>=, 4, "#{path} has a contents list"
      anchors.each { |anchor| assert_select "section[id='#{anchor}'] h2", { count: 1 }, "#{path} has no section ##{anchor}" }
      # Each code block is a region, which axe tells apart by its label.
      labels = css_select("pre[role=region]").map { |region| region["aria-label"] }
      assert_equal labels.uniq, labels, "#{path} labels two code blocks alike"
    end
  end

  test "each guide is in search and llms.txt" do
    documents = DocsSearch.documents
    GUIDES.each do |path, title|
      assert documents.any? { |document| document.url == path && document.title == title && document.featured }, "#{path} is not in search"
      assert_operator documents.count { |document| document.url.start_with?("#{path}#") }, :>=, 4, "#{path}'s sections are not in search"
    end

    get "/llms.txt"
    GUIDES.each { |path, title| assert_includes response.body, "[#{title}](doc/guides/#{path.delete_prefix("/")}.md)" }
  end

  test "the forms guide's views render the kit's controls" do
    Object.const_set(:Currency, Module.new { def self.codes = %w[JPY EUR] })
    builder = sample(DocsForms::BUILDER, project: Project.new)
    assert_select_in builder, "form [data-slot=field] select[name='project[currency]']"
    assert_select_in builder, "form input[type=submit].lc-button--primary, form button[type=submit].lc-button--primary"
    Object.send(:remove_const, :Currency)
    assert_select_in sample(DocsForms::VALIDATE_FORM, project: DocsProject.invalid_example), "form[data-lc-validate] [data-slot=error-summary] a[href='#docs_project_name']"
    assert_select_in sample(DocsForms::UNSAVED, post: Post.new), "form[data-lc-warn-unsaved='Leave without saving your post?'][data-lc-draft] textarea[name='post[body]']"
    assert_select_in sample(DocsForms::AUTO_SUBMIT, settings: Settings.new), "form[data-lc-autosubmit][action='/settings_path'] input[type=checkbox][name='settings[weekly_digest]']"
    assert_select_in sample(DocsForms::FILTER, places: []), "form[method=get][data-lc-autosubmit][data-turbo-frame=places] input[type=search][name=q]"
    note = sample(DocsForms::OPTIMISTIC, locals: { note: Note.new(id: 7, title: "Q3", archived: true) })
    assert_select_in note, "li#note_7[data-archived] form[data-lc-optimistic='#{{ "#note_7" => { "data-archived" => "" } }.to_json}']"
    assert_select_in sample(DocsForms::STEPS, signup: Signup.new), "form fieldset input[name='signup[email]'][required]"
    comboboxes = sample(DocsForms::COMBOBOX, visit: Visit.new(payer_id: 2), group: Data.define(:members).new([ Member.new(1, "Aiko"), Member.new(2, "Ben") ]))
    assert_select_in comboboxes, ".lc-combobox input[type=hidden][name='visit[payer_id]'][value='2']"
    assert_select_in comboboxes, ".lc-combobox[data-lc-combobox-src='/search_cafes_path']"
    assert_select_in sample(DocsForms::COMBOBOX_RESULTS, frame: "visit_cafe_id-results", cafes: [ Data.define(:id, :name, :area).new(1, "Fuglen", "Tomigaya") ]), "[role=option]", text: /Fuglen/
    with_tags do
      choices = sample(DocsForms::CHOICES, review: Review.new(stars: 4, tags: "coffee,wifi"))
      assert_select_in choices, "input[type=radio][name='review[stars]'][value='4'][checked]"
      assert_select_in choices, ".lc-tag-input input[type=hidden][name='review[tags][]'][value=wifi]"
      assert_select_in choices, "datalist option[value=quiet]"
    end
    assert_select_in sample(DocsForms::AVATAR, user: User.new(name: "Aiko")), "input[type=file][name='user[avatar]'][data-direct-upload-url]"
    assert_select_in sample(DocsForms::COMBINED, project: DocsProject.new, settings: Settings.new), "form[data-lc-validate][data-lc-warn-unsaved][data-lc-draft]"
    assert_select_in sample(DocsForms::COMBINED, project: DocsProject.new, settings: Settings.new), "form[data-lc-autosubmit][data-lc-optimistic='{}']"
  end

  test "the tags parameters split what arrives without JavaScript" do
    controller = Class.new(ActionController::Base) { attr_accessor :params }.new
    controller.class.class_eval(DocsForms::CHOICES_PARAMS)
    controller.params = ActionController::Parameters.new(review: { stars: "4", tags: [ "coffee, wifi", "coffee" ] })

    assert_equal({ "stars" => "4", "tags" => %w[coffee wifi] }, controller.review_params.to_h)
  end

  test "the requests guide's views render" do
    assert_select_in sample(DocsRequests::LAYOUT), "#toasts[data-slot=toast-region] template[data-lc-request-toasts]"
    assert_select_in sample(DocsRequests::PENDING, week: Date.new(2026, 12, 7), comment: Comment.new), "a.lc-pending\\:opacity-60[href='/schedule_path']"
    undo = sample(DocsRequests::UNDO_STREAM, expense: Expense.new(id: 3))
    assert_select_in undo, "turbo-stream[action=remove][target=expense_3]"
    assert_select_in undo, "turbo-stream[action=append][target=toasts]"
    assert_includes undo, "/expense_restoration_path"
    assert_select_in sample(DocsRequests::ANNOUNCE, expense: "Lunch"), "turbo-stream[action=lc_announce][politeness=polite]"
  end

  test "the turbo guide's views render" do
    assert_select_in sample(DocsTurbo::LAYOUT), "head meta[name=turbo-refresh-method][content=morph] ~ meta[name=view-transition]"
    assert_select_in sample(DocsTurbo::DIALOG_FRAME, frame: "modal"), "turbo-frame#modal dialog#settings[data-lc-sheet-open=true]"
    assert_select_in sample(DocsTurbo::LAYOUT), "body turbo-frame#modal ~ #lc-hotkeys"
    assert_select_in sample(DocsTurbo::OPENERS, expenses: [ Expense.new(id: 1) ]), "[data-lc-menu] [aria-controls=expense-actions]"
    assert_select_in sample(DocsTurbo::OPENERS, expenses: []), "button[data-lc-dialog-open=invite]"
    assert_select_in sample(DocsTurbo::POLL_UNTIL, import: Data.define(:status) { def finished? = false }.new("Running")), "turbo-frame#import p[data-lc-poll='5s']"
    assert_select_in sample(DocsTurbo::CACHE, locals: { notice: "Saved" }), "div[data-turbo-temporary]", text: "Saved"
    assert_select_in sample(DocsTurbo::LAZY, activities: []), "turbo-frame#activity.lc-lazy-frame[src='/activity_path'][loading=lazy]"
    assert_select_in sample(DocsTurbo::INFINITE, pagy: Pagy.new(1, 2), places: []), "[data-slot=infinite-scroll-next]"
    assert_select_in sample(DocsTurbo::POLL), "turbo-frame#build[data-lc-poll='15s'][refresh=morph]"
    assert_select_in sample(DocsTurbo::POLL), "turbo-frame#queue[data-lc-poll='1m']"
    project = Data.define(:id, :name).new(5, "Atlas")
    assert_select_in sample(DocsTurbo::TRANSITION, project: project, locals: { project: project }), "h1[data-lc-transition-name=project-5]"
  end

  test "the fast pages guide's views render" do
    pending = sample(DocsFastPages::PENDING_DELAY, comment: Comment.new)
    assert_select_in pending, "form p.opacity-0.delay-400.in-lc-pending\\:opacity-100.in-lc-pending\\:delay-150", text: "Posting…"
    images = sample(DocsFastPages::IMAGES)
    assert_select_in images, "picture img[fetchpriority=high][width='1600'][height='900'][sizes]:not([loading])"
    assert_select_in images, "img[loading=lazy][width='400'][height='300']"
    assert_select_in sample(DocsFastPages::FONT_PRELOAD), "link[rel=preload][as=font][type='font/woff2'][crossorigin=anonymous]"
  end

  test "the motion guide's CSS keeps to the guide, and it links each source" do
    require "lostcoords/ui/motion_check"
    DocsMotion.css.each do |css|
      assert_equal [], Lostcoords::Ui::MotionCheck.new(":root { --lc-duration-hover-out: 150ms; --lc-duration-row: 280ms; --lc-duration-enter-sm: 180ms; --lc-duration-exit-sm: 120ms }\n#{css}").findings.map(&:to_s)
    end
    get "/motion"
    DocsMotion::SOURCES.each_value { |_, url| assert_select "a[href=?]", url }
  end

  test "the errors guide's code parses, and it links each source" do
    [ DocsErrors::CONTROLLER, DocsErrors::ERROR_PAGES, DocsErrors::IDEMPOTENT ].each do |ruby|
      assert RubyVM::InstructionSequence.compile(ruby), "does not parse: #{ruby[0, 60]}"
    end
    assert_select_in sample(DocsErrors::STREAM_STATE), "p.in-data-lc-stream-disconnected\\:block"
    get "/errors"
    DocsErrors::SOURCES.each_value { |_, url| assert_select "a[href=?]", url }
    assert_select "[id=failures]"
  end

  test "the page budgets exist as the fast pages guide names them" do
    require "lostcoords/ui/test/page_assertions"
    budget = File.read(Lostcoords::Ui::Engine.root.join("lib/lostcoords/ui/test/page_budget.mjs"))
    assert_includes budget, "export async function assertPage(page, budget = {})"
    assert Lostcoords::Ui::Test::PageAssertions.method_defined?(:assert_lc_page)
    assert_equal %i[html_bytes elements controllers cls long_tasks back largest_image work], Lostcoords::Ui::Test::PageAssertions::BUDGET.keys
    assert Lostcoords::Ui::Test::PageAssertions::MEASURE.start_with?("async function measurePage(budget)")
    assert Lostcoords::Ui::Test::PageAssertions::BACK.start_with?("async function backProblems(listeners)")
  end

  test "the CSP sample gives each response its own nonce" do
    config = Class.new do
      attr_reader :policy
      attr_accessor :content_security_policy_nonce_generator, :content_security_policy_nonce_directives
      def content_security_policy(&block) = @policy = ActionDispatch::ContentSecurityPolicy.new(&block)
    end.new
    application = Object.new
    application.define_singleton_method(:config) { config }
    application.define_singleton_method(:configure) { |&block| instance_eval(&block) }
    Module.new { const_set(:Rails, Data.define(:application).new(application)) }.module_eval(DocsTurbo::CSP)

    assert_equal %w[script-src], config.content_security_policy_nonce_directives
    assert_not_equal config.content_security_policy_nonce_generator.call(nil), config.content_security_policy_nonce_generator.call(nil)
    assert_equal "script-src 'self'", config.policy.build
  end

  test "the testing guide's checks exist as it names them" do
    Class.new(ActiveSupport::TestCase) { include Lostcoords::Ui::Test::ContractAssertions }.new("check").then do |check|
      Dir.mktmpdir do |root|
        FileUtils.mkdir_p("#{root}/app/views")
        File.write("#{root}/app/views/show.html.erb", %(<div class="lc-own-thing lc-button"></div>))
        check.assert_lc_contract(root: root, allow: %w[lc-own-thing])
      end
    end
    Rails.application.load_tasks unless Rake::Task.task_defined?("lostcoords_ui:check_stylesheet")
    assert Rake::Task.task_defined?("lostcoords_ui:check_stylesheet")
    assert_includes DocsTesting::HOST_CHECK, "--dry-run"
    assert_includes File.read(Lostcoords::Ui::Engine.root.join("bin/host-check")), "bin/test integration"
  end

  test "the deprecation settings make the kit's warnings raise" do
    deprecator = Rails.application.deprecators[:lostcoords_ui]
    behavior = deprecator.behavior
    deprecator.behavior = :raise

    assert_raises(ActiveSupport::DeprecationException) { Lostcoords::Ui.deprecate("lc_button size: :xs", "0.23.0", "use size: :sm") }
  ensure
    deprecator.behavior = behavior
  end

  private
    # Renders an ERB sample with the instance variables given and the app's routes stubbed: each
    # path helper returns its own name. frame: is the Turbo frame the request names.
    def sample(source, locals: {}, frame: nil, **assigns)
      request = ActionDispatch::TestRequest.create
      request.headers["Turbo-Frame"] = frame if frame
      view = ApplicationController.new.tap { it.request = request }.view_context
      view.assign(assigns)
      ROUTES.each { |route| view.define_singleton_method(route) { |*, **| "/#{route}" } }
      # The docs' stylesheet is built after the Ruby tests run.
      view.define_singleton_method(:stylesheet_link_tag) { |*, **| "" }
      view.render(inline: source, locals: locals)
    end

    def assert_select_in(html, selector, **options)
      fragment = Nokogiri::HTML5(html)
      matches = fragment.css(selector)
      matches = matches.select { |node| options[:text] === node.text } if options[:text]
      assert matches.any?, "#{selector} is not in:\n#{html}"
    end

    def with_tags
      Object.const_set(:Tag, Module.new { def self.names = %w[coffee wifi quiet] })
      yield
    ensure
      Object.send(:remove_const, :Tag)
    end
end
