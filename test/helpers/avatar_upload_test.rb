require "test_helper"

module Lostcoords::Ui
  class AvatarUploadTest < HelperTest
    test "an avatar upload is the avatar, a label around a hidden file input, and the crop dialog" do
      root = fragment(view.lc_avatar_upload(name: "user[avatar]", person: "Alex Lee")).at_css("div.lc-avatar-upload[data-controller=lc-avatar-upload]")
      input = root.at_css("label[data-slot=avatar-upload-choose] > input[type=file]")
      dialog = root.at_css("dialog#user_avatar-crop")

      assert_equal %w[empty 512], [ root["data-state"], root["data-lc-avatar-upload-crop-size-value"] ]
      assert_includes root["data-action"], "drop->lc-avatar-upload#drop"
      assert_equal "Alex Lee", root.at_css("[data-slot=avatar]")["aria-label"]
      assert_nil root.at_css("[data-slot=avatar-image]")
      assert_equal %w[user[avatar] user_avatar image/* lc-sr-only], [ input["name"], input["id"], input["accept"], input["class"] ]
      assert_equal "Choose a photo", input.parent.text
      assert_nil root.at_css("[data-slot=avatar-upload-remove]")
      assert_equal [ "", nil ], dialog.at_css("[data-slot=dialog-close]").then { [ it["data-lc-dialog-close"], it["data-action"] ] }, "asks to close, which runs the cancel openDialog was given"
      assert_equal "Crop photo", dialog.at_css("[data-slot=dialog-title]").text
    end

    test "the crop stage is keyboard operable, described by its hint, and doesn't drag a sheet" do
      stage = fragment(view.lc_avatar_upload(name: "user[avatar]")).at_css("[data-slot=avatar-upload-stage]")

      assert_equal %w[application 0 user_avatar-crop-hint], [ stage["role"], stage["tabindex"], stage["aria-describedby"] ]
      assert stage.key?("data-lc-sheet-no-drag")
      assert_includes stage["data-action"], "wheel->lc-avatar-upload#wheel:!passive"
      assert_equal "", stage.at_css("img[data-slot=avatar-upload-image]")["alt"]
      zoom = stage.parent.at_css("[data-slot=avatar-upload-zoom] input[type=range]")
      assert_equal %w[1 4 Zoom], [ zoom["min"], zoom["max"], zoom["aria-label"] ]
    end

    test "a photo it has shows, with a remove checkbox, and the controller knows it" do
      root = fragment(view.lc_avatar_upload(name: "user[avatar]", person: "Sam", src: "/sam.webp", remove: "user[remove_avatar]", crop_size: 256, size: :lg)).at_css(".lc-avatar-upload")
      remove = root.at_css("label[data-slot=avatar-upload-remove] > input[type=checkbox]")

      assert_equal %w[photo /sam.webp 256], [ root["data-state"], root["data-lc-avatar-upload-original-value"], root["data-lc-avatar-upload-crop-size-value"] ]
      assert_equal "/sam.webp", root.at_css("[data-slot=avatar] > img[data-slot=avatar-image]")["src"]
      assert_includes root.at_css("[data-slot=avatar]")["class"].split, "lc-avatar--lg"
      assert_equal %w[user[remove_avatar] 1], [ remove["name"], remove["value"] ]
      assert_nil remove["checked"]
      assert_equal "Remove photo", remove.parent.text
    end

    test "errors mark the input and show under it, disabled: disables both controls, and the labels translate" do
      html = I18n.with_locale(:ja) { fragment(view.lc_avatar_upload(name: "photo", src: "/a.png", remove: "remove_photo", error: "is too large", disabled: true)) }
      input = html.at_css("input[type=file]")

      assert_equal %w[true photo-error], [ input["aria-invalid"], input["aria-describedby"] ]
      assert_equal "true", html.at_css(".lc-avatar-upload")["data-invalid"]
      assert_equal "エラー：is too large", html.at_css(".lc-avatar-upload + p#photo-error").text
      assert input.key?("disabled") && html.at_css("input[type=checkbox]").key?("disabled")
      assert_equal "写真を選ぶ", html.at_css("[data-slot=avatar-upload-choose]").text
      assert_raises(ArgumentError) { view.lc_avatar_upload(person: "A") }
      assert_raises(ArgumentError) { view.lc_avatar_upload(name: "a", crop_size: "big") }
    end

    test "form.avatar_upload names the input and the remove checkbox after the model, and passes input options on" do
      html = fragment(view.lc_form_with(model: DocsProject.invalid_example, url: "/x") do |f|
        f.avatar_upload(:name, person: "Design system", remove: :email, accept: "image/png", input_attributes: { data: { testid: "photo" } })
      end)
      input = html.at_css("input[type=file]")

      assert_equal %w[docs_project[name] docs_project_name image/png photo], [ input["name"], input["id"], input["accept"], input["data-testid"] ]
      assert_equal "true", input["aria-invalid"]
      assert_equal "docs_project[email]", html.at_css("input[type=checkbox]")["name"]
      assert_equal "empty", html.at_css(".lc-avatar-upload")["data-state"]
      assert html.at_css("#docs_project_name-error")
    end

    test "trigger: :icon puts a label badge for the input on the avatar, and with remove: a menu of Change and Remove" do
      root = fragment(view.lc_avatar_upload(name: "user[avatar]", person: "Mia", src: "/mia.webp", trigger: :icon, remove: "user[remove_avatar]", remove_confirm: "Remove it?")).at_css(".lc-avatar-upload")
      avatar = root.at_css("[data-slot=avatar-upload-avatar][data-lc-avatar-upload-target=avatar]")
      menu = avatar.at_css("[data-slot=avatar-upload-menu]")
      badge = avatar.at_css("label[data-slot=avatar-upload-icon]")

      assert_nil root.at_css("[data-slot=avatar-upload-actions]")
      assert_equal "Remove it?", root["data-lc-avatar-upload-remove-confirm-value"]
      assert_equal %w[user_avatar Choose\ a\ photo], [ badge["for"], badge.text ]
      # The input follows its badge, so the badge shows the input's focus, and is named without it.
      assert_equal "user_avatar", badge.next_element["id"]
      assert_equal "Choose a photo", badge.next_element["aria-label"]
      assert_equal "Profile photo", menu.at_css("button.lc-avatar-badge[aria-haspopup=menu]")["aria-label"]
      items = menu.css("[role=menuitem]")
      assert_equal [ "Change photo", "Remove photo" ], items.map { |item| item.text.strip }
      assert_includes items.first["data-action"], "lc-avatar-upload#choose"
      assert_includes items.last["data-action"], "lc-avatar-upload#discard"
      remove = avatar.at_css("[data-slot=avatar-upload-remove][hidden] > input[type=checkbox][name='user[remove_avatar]']")
      assert_nil remove["data-action"]
    end

    test "trigger: :badge is trigger: :icon now" do
      assert_equal "trigger: :badge was removed in 0.24.0; use trigger: :icon", assert_raises(ArgumentError) { view.lc_avatar_upload(name: "photo", trigger: :badge) }.message
    end

    test "without remove: the badge only picks, and trigger: false leaves the picking to the caller" do
      badge = fragment(view.lc_avatar_upload(name: "photo", trigger: :icon)).at_css(".lc-avatar-upload")
      assert badge.at_css("label[data-slot=avatar-upload-icon]")
      assert_nil badge.at_css("[data-slot=avatar-upload-menu]")

      bare = fragment(view.lc_avatar_upload(name: "photo", label: "New photo", trigger: false)).at_css(".lc-avatar-upload")
      assert_nil bare.at_css("label")
      assert_equal "New photo", bare.at_css("input[type=file]")["aria-label"]
    end

    test "without a photo the avatar takes initials: and color:, a block replaces it, and initials_from: wires the field" do
      root = fragment(view.lc_avatar_upload(name: "photo", person: "Ana Ruiz", initials: "AN", color: "#1f3a5f", initials_from: "user_name",
        avatar_attributes: { style: "--lc-avatar-color: black" })).at_css(".lc-avatar-upload")
      avatar = root.at_css("[data-slot=avatar]")

      assert_equal "AN", avatar.at_css("[data-slot=avatar-initials]").text
      assert_includes avatar["class"].split, "lc-avatar--color"
      assert_includes avatar["style"], "--lc-avatar-bg: #1f3a5f"
      assert_includes avatar["style"], "--lc-avatar-color: black"
      assert_equal "user_name", root["data-lc-avatar-upload-initials-from-value"]

      own = fragment(view.lc_avatar_upload(name: "photo", person: "Ana") { view.lc_avatar("Pick a colour", as: :button) }).at_css(".lc-avatar-upload")
      assert_equal "Pick a colour", own.at_css("[data-slot=avatar-upload-avatar] > button[data-slot=avatar]")["aria-label"]
      assert_equal 1, own.css("[data-slot=avatar]").size
    end

    test "rotate: adds the turns and the straighten slider, and every crop has zoom buttons" do
      plain = fragment(view.lc_avatar_upload(name: "photo")).at_css("dialog")
      assert_equal [ "Zoom out", "Zoom in" ], plain.css("[data-slot=avatar-upload-zoom] button").map { |button| button["aria-label"] }
      assert_nil plain.at_css("[data-slot=avatar-upload-rotate]")

      turns = fragment(view.lc_avatar_upload(name: "photo", rotate: true)).at_css("[data-slot=avatar-upload-rotate]")
      slider = turns.at_css("input[type=range]")
      assert_equal [ "Rotate left", "Rotate right" ], turns.css("button").map { |button| button["aria-label"] }
      assert_equal %w[-45 45 0 Straighten], [ slider["min"], slider["max"], slider["value"], slider["aria-label"] ]
    end

    test "form.avatar_upload keeps the upload's options and its block from the input" do
      html = fragment(view.lc_form_with(model: DocsProject.invalid_example, url: "/x") do |f|
        f.avatar_upload(:name, trigger: :icon, color: "teal", initials_from: "x", rotate: true) { view.lc_avatar("Own") }
      end)
      input = html.at_css("input[type=file]")

      assert_equal [ nil, nil, nil ], [ input["trigger"], input["color"], input["rotate"] ]
      assert html.at_css("label[data-slot=avatar-upload-icon]")
      assert_equal "Own", html.at_css("[data-slot=avatar]")["aria-label"]
    end

    test "form.avatar_upload makes the form multipart and places class: and attributes on its root" do
      builder = nil
      html = fragment(view.lc_form_with(model: DocsProject.invalid_example, url: "/x") do |f|
        builder = f
        f.avatar_upload(:name, class: "self-center", data: { track: "a" }, input_attributes: { data: { probe: "b" } })
      end)
      root = html.at_css("[data-slot=avatar-upload]")
      input = html.at_css("input[type=file]")

      assert builder.multipart?
      assert_includes root["class"], "self-center"
      assert_equal "a", root["data-track"]
      assert_nil input["class"].to_s[/self-center/]
      assert_nil input["data-track"]
      assert_equal "b", input["data-probe"]
    end

    Attachment = Struct.new(:key, :saved) do
      def attached? = true
      def attachment = Struct.new(:persisted?).new(saved)
    end
    class Person
      extend ActiveModel::Naming
      include ActiveModel::Conversion
      attr_reader :avatar

      def initialize(avatar) = @avatar = avatar
      def persisted? = false
      def self.name = "Person"
    end

    test "form.avatar_upload shows the attachment once it is saved, and src: wins" do
      view.define_singleton_method(:url_for) { |target| target.is_a?(Attachment) ? "/blobs/#{target.key}" : super(target) }
      photo = ->(person, **options) { fragment(view.lc_form_with(model: person, url: "/x") { |f| f.avatar_upload(:avatar, **options) }).at_css("[data-slot=avatar-image]")&.[]("src") }

      assert_equal "/blobs/sam", photo.(Person.new(Attachment.new("sam", true)))
      assert_nil photo.(Person.new(Attachment.new("failed", false)))
      assert_nil photo.(Person.new(nil))
      assert_equal "/thumb.webp", photo.(Person.new(Attachment.new("sam", true)), src: "/thumb.webp")
    end
  end
end
