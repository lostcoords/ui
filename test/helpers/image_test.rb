require "test_helper"
require "tmpdir"

module Lostcoords::Ui
  class ImageTest < HelperTest
    test "lc_image writes the asset's width and height and keeps the options" do
      image = render('<%= lc_image "sample-bar.svg", alt: "", class: "w-64 h-auto", fetchpriority: "high" %>').at_css("img")

      assert_equal %w[120 40 w-64\ h-auto high], %w[width height class fetchpriority].map { image[it] }
      assert_match(%r{/assets/sample-bar-\h+\.svg}, image["src"])
    end

    test "a real lossless WebP in the dummy app reads as it was written" do
      assert_equal [ 400, 300 ], ImageSize.read(Rails.root.join("app/assets/images/cafe-400.webp"))
    end

    test "a size of its own wins over the file's" do
      image = render('<%= lc_image "sample-bar.svg", alt: "", width: 60, height: 20 %>').at_css("img")

      assert_equal %w[60 20], %w[width height].map { image[it] }
    end

    test "an asset that doesn't exist, or a URL, names itself in an ArgumentError" do
      assert_match "can't find nope.png", assert_raises(ArgumentError) { view.lc_image("nope.png", alt: "") }.message
      assert_match "not a URL", assert_raises(ArgumentError) { view.lc_image("https://example.com/a.png", alt: "") }.message
    end

    test "each format's size is read from its header" do
      {
        "a.svg" => [ '<svg viewBox="0 0 194.46875 35.7">', [ 194, 36 ] ],
        "b.svg" => [ '<svg width="48" height="16px">', [ 48, 16 ] ],
        "a.png" => [ "\x89PNG\r\n\x1a\n".b + [ 13, "IHDR", 512, 96 ].pack("NA4NN"), [ 512, 96 ] ],
        "a.gif" => [ "GIF89a".b + [ 30, 20 ].pack("vv"), [ 30, 20 ] ],
        "a.jpg" => [ "\xFF\xD8".b + "\xFF\xE0".b + [ 16 ].pack("n") + "JFIF".b.ljust(14, "\0") + "\xFF\xC0".b + [ 17, 8, 300, 400 ].pack("nCnn"), [ 400, 300 ] ],
        "a.webp" => [ webp("VP8X", "\0\0\0\0".b + [ 1513 ].pack("V")[0, 3] + [ 3129 ].pack("V")[0, 3]), [ 1514, 3130 ] ],
        "b.webp" => [ webp("VP8L", "\x2F".b + [ (799) | (599 << 14) ].pack("V")), [ 800, 600 ] ],
        "c.webp" => [ webp("VP8 ", "\0\0\0".b + "\x9D\x01\x2A".b + [ 640, 480 ].pack("vv")), [ 640, 480 ] ],
        "a.avif" => [ "\0\0\0\x1cftypavif".b + "\0\0\0\x14ispe\0\0\0\0".b + [ 1920, 1080 ].pack("NN"), [ 1920, 1080 ] ]
      }.each do |name, (bytes, size)|
        Dir.mktmpdir { |dir| assert_equal size, ImageSize.read(File.join(dir, name).tap { File.binwrite(it, bytes) }), name }
      end
    end

    test "a file whose size it can't read raises an ArgumentError naming the file" do
      Dir.mktmpdir do |dir|
        { "empty.png" => "", "flat.svg" => "<svg>", "photo.bmp" => "BM", "short.jpg" => "\xFF\xD8".b }.each do |name, bytes|
          path = File.join(dir, name).tap { File.binwrite(it, bytes) }

          assert_match name, assert_raises(ArgumentError) { ImageSize.read(path) }.message
        end
      end
    end

    private
      def webp(chunk, body) = "RIFF\0\0\0\0WEBP".b + chunk.b + [ body.bytesize ].pack("V") + body.b
  end
end
