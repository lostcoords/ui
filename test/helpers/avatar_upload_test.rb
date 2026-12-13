require "test_helper"

module Lostcoords::Ui
  class AvatarUploadTest < HelperTest
    test "an avatar upload is the avatar, a label around a hidden file input, and the crop dialog" do
      root = fragment(view.lc_avatar_upload(name: "user[avatar]", person: "Alex Lee")).at_css("div.lc-avatar-upload[data-controller=lc-avatar-upload]")
      input = root.at_css("label[data-slot=avatar-upload-choose] > input[type=file]")
      dialog = root.at_css("dialog#user_avatar-crop")

      assert_equal %w[empty 512], [ root["data-state"], root["data-lc-avatar-upload-crop-size"] ]
      assert_equal "Alex Lee", root.at_css("[data-slot=avatar]")["aria-label"]
      assert_nil root.at_css("[data-slot=avatar-image]")
      assert_equal %w[user[avatar] user_avatar image/* lc-sr-only], [ input["name"], input["id"], input["accept"], input["class"] ]
      assert_equal "Choose Photo", input.parent.text
      assert_nil root.at_css("[data-slot=avatar-upload-remove]")
      assert_equal [ "", nil ], dialog.at_css("[data-slot=dialog-close]").then { [ it["data-lc-dialog-close"], it["data-action"] ] }, "asks to close, which runs the cancel openDialog was given"
      assert_equal "Crop Photo", dialog.at_css("[data-slot=dialog-title]").text
    end

    test "a photo it has shows, with a remove checkbox, and the controller knows it" do
      root = fragment(view.lc_avatar_upload(name: "user[avatar]", person: "Sam", src: "/sam.webp", remove: "user[remove_avatar]", crop_size: 256, size: :lg)).at_css(".lc-avatar-upload")
      remove = root.at_css("label[data-slot=avatar-upload-remove] > input[type=checkbox]")

      assert_equal %w[photo /sam.webp 256], [ root["data-state"], root["data-lc-avatar-upload-original"], root["data-lc-avatar-upload-crop-size"] ]
      assert_equal "/sam.webp", root.at_css("[data-slot=avatar] > img[data-slot=avatar-image]")["src"]
      assert_includes root.at_css("[data-slot=avatar]")["class"].split, "lc-avatar--lg"
      assert_equal %w[user[remove_avatar] 1], [ remove["name"], remove["value"] ]
      assert_nil remove["checked"]
      assert_equal "Remove Photo", remove.parent.text
    end

    test "errors mark the input and show under it, disabled: disables both controls, and the labels translate" do
      html = I18n.with_locale(:ja) { fragment(view.lc_avatar_upload(name: "photo", src: "/a.png", remove: "remove_photo", error: "is too large", disabled: true)) }
      input = html.at_css("input[type=file]")

      assert_equal %w[true photo-error], [ input["aria-invalid"], input["aria-describedby"] ]
      assert_equal "true", html.at_css(".lc-avatar-upload")["data-invalid"]
      assert_equal "エラー：is too large", html.at_css(".lc-avatar-upload + p#photo-error").text
      assert input.key?("disabled") && html.at_css("input[type=checkbox]").key?("disabled")
      assert_equal "写真を選択", html.at_css("[data-slot=avatar-upload-choose]").text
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
