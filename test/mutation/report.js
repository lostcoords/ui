import { renameSync, writeFileSync } from "node:fs"

class MutationReport {
  static inject = ["options"]

  constructor(options) {
    this.fileName = options.jsonReporter.fileName
  }

  onMutationTestReportReady(report) {
    // The command runner puts the whole test log in statusReason for each kill.
    // Keep the source and replacements so equivalent mutants can be scored and survivors replayed.
    const files = Object.fromEntries(
      Object.entries(report.files).map(([file, { language, source, mutants }]) => [
        file,
        {
          language,
          source,
          mutants: mutants.map(({ id, mutatorName, status, replacement, location }) => ({
            id,
            mutatorName,
            status,
            replacement,
            location,
          })),
        },
      ]),
    )
    const temporary = `${this.fileName}.tmp`
    writeFileSync(temporary, JSON.stringify({ files }))
    renameSync(temporary, this.fileName)
  }
}

export const strykerPlugins = [
  { kind: "Reporter", name: "lcui-json", injectableClass: MutationReport },
]
