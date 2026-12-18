// What tsc holds of the tsf plugin (bin/lint types): the plugin is assignable to tsf's contract, written here as tsf
// declares it (src/http/plugin.ts) and apart from the kit's copy, so that a drift of either fails.
import { lostcoordsUi } from "./index.ts"

interface TsfPluginApi {
  request(): Request | undefined
  locale(): string | undefined
  validation(reader: (request: Request) => readonly string[] | undefined): void
  stimulusControllers(options: { prefix: string }): void
}

interface TsfPlugin {
  name: string
  setup(api: TsfPluginApi): void
}

export const plugin: TsfPlugin = lostcoordsUi()
export const plugins: TsfPlugin[] = [lostcoordsUi(), { name: "other", setup: () => {} }]
