# The code on the strings guide (app/views/home/strings.html.erb): changing one string of the kit's.
module DocsStrings
  RAILS = <<~YAML.strip.freeze
    ja:
      lostcoords:
        ui:
          dialog:
            cancel: "やめる"
  YAML

  TYPESCRIPT = <<~TS.strip.freeze
    import { connectLocale } from "@lostcoords/ui/jsx"
    import { ja } from "@lostcoords/ui/locales"

    connectLocale(() => request.locale, {
      ja: { ...ja, dialog: { ...ja.dialog, cancel: "やめる" } },
    })
  TS
end
