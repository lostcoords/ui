// The host contract this adapter accepts. A tsf app checks its own App options at the call site.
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
