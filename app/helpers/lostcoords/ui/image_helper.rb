module Lostcoords::Ui
  module Image
    extend Component
  end

  module ImageHelper
    # image_tag with the file's own width and height, so the browser keeps the image's room from
    # the first paint: a picture sized by CSS width alone (`w-64 h-auto`) is 0px tall until the
    # file arrives and then pushes the page down. CSS still sets the rendered size. The size is
    # read from the asset's header (svg, png, gif, jpg, webp, avif) and kept per file; a file it
    # can't read, or an asset that doesn't exist, raises ArgumentError naming it. An image above
    # the fold also passes fetchpriority: "high" and no loading: "lazy".
    #
    # width: and height: of its own win over the file's (srcset images that render smaller).
    def lc_image(source, **options)
      Image.parse(variant: options.delete(:variant), alt: options.fetch(:alt, "")) => [ { variant: }, _ ]
      width, height = ImageSize.read(lc_image_file(source))
      options[:class] = class_names("lc-image--outline", options[:class]) if variant == :outline
      image_tag(source, width:, height:, **options)
    end

    private
      # The file Rails serves for source: Propshaft's or Sprockets' asset, else public/.
      def lc_image_file(source)
        raise ArgumentError, "lc_image takes an asset's name, not a URL: #{source}" if source.to_s.match?(%r{\A(?:[a-z]+:)?//}i)

        assets = Rails.application.assets
        found = if assets.respond_to?(:load_path) then assets.load_path.find(source.to_s)&.path
        elsif assets.respond_to?(:find_asset) then assets.find_asset(source.to_s)&.filename
        end
        found ||= Rails.public_path.join(source.to_s.delete_prefix("/")).then { it if it.file? }
        raise ArgumentError, "lc_image can't find #{source} in the asset pipeline or public/" unless found

        found
      end
  end
end
