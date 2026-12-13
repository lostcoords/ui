/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { type Attrs, attributes, lcClass } from "../attributes.ts"
import type { LcCodeBlockProps, LcCodeBlockSourceProps } from "../generated/types.ts"
import { type Child, type Html, h, nothing } from "../jsx.ts"
import { parse } from "../spec.ts"
import { collect, lcLabel, part, scoped } from "../support.tsx"
import { t } from "../translate.ts"
import { LcButton } from "./button.tsx"
import { LcCopyButton } from "./copy_button.tsx"
import type { IconName } from "./icon.tsx"
import { LcIconBadge } from "./icon_badge.tsx"
import { randomId } from "./icon_button.tsx"

const LANGUAGES: Record<string, string> = {
  erb: "ERB",
  ruby: "Ruby",
  tsx: "TSX",
  typescript: "TypeScript",
  javascript: "JavaScript",
  css: "CSS",
  html: "HTML",
  shell: "Shell",
  json: "JSON",
  yaml: "YAML",
  text: "Text",
}

type Source = {
  label: Child
  value: string | null
  icon: string | null
  language: string | null
  title: string | null
  content: Child
  lines: number
  attributes: Attrs
}

const text = (child: Child): string =>
  Array.isArray(child)
    ? child.map(text).join("")
    : child == null || child === false
      ? ""
      : String(child)

/** What LcCodeBlock collects: each Source adds a tab and its panel, which LcCodeBlock renders after its parts ran. */
const codeBlockParts = (sources: Source[], language: string | null) => ({
  Source: ({ children, label, ...props }: LcCodeBlockSourceProps): Html => {
    const [{ value, icon, language: given, title }, rest] = parse("code_block", "Source", props)
    const name = value ?? (label == null ? null : text(label))
    if (name != null && sources.some((source) => source.value === name))
      throw new TypeError(`LcCodeBlock: duplicate source value ${name}`)
    const code = text(children)
    sources.push({
      label: label ?? null,
      value: name,
      icon: icon ?? null,
      language: given ?? language,
      title: title ?? null,
      content: code,
      lines: code.split(/\n/).length - (code.endsWith("\n") ? 1 : 0),
      attributes: rest,
    })
    return nothing
  },
})

/**
 * Source code in a block that scrolls on its own, has a copy button and shows its first maxLines lines before a
 * button that shows the rest. One source, as the children, has no header: its language and the copy button are a
 * chip in the top-right corner. Several, as `<LcCodeBlock.Source label icon language>`, have a header of tabs.
 */
function CodeBlock({ children, ...props }: LcCodeBlockProps): Html {
  const [{ id: given, label, language, title, maxLines, copy, attached }, rest] = parse(
    "code_block",
    "LcCodeBlock",
    props,
  )
  if (given != null) lcLabel(given, "id")
  if (label != null) lcLabel(label, "label")
  if (maxLines != null && !(Number.isInteger(maxLines) && maxLines > 0))
    throw new TypeError("LcCodeBlock: maxLines must be a positive integer or null")

  const sources: Source[] = []
  const { content } = collect(children, "LcCodeBlock", codeBlockParts(sources, language ?? null))
  const code = text(content)
  if (sources.length === 0) {
    if (code === "") throw new TypeError("LcCodeBlock needs a source or Source parts that add them")
    sources.push({
      label: null,
      value: null,
      icon: null,
      language: language ?? null,
      title: title ?? null,
      content: code,
      lines: code.split(/\n/).length - (code.endsWith("\n") ? 1 : 0),
      attributes: {},
    })
  }
  const id = given ?? `lc-code-block-${randomId()}`
  const tabbed = sources.length > 1
  if (tabbed && title != null)
    throw new TypeError(
      "LcCodeBlock: title names a block with one source; give each source in a block its own label",
    )
  if (tabbed && label == null)
    throw new TypeError(
      "LcCodeBlock: a block with several sources needs a label to name its tab list",
    )

  const bodies = sources.map((entry, index) => {
    const preId = tabbed ? `${id}-${index}-code` : `${id}-code`
    const language = entry.language
    const languageName = language ? (LANGUAGES[language] ?? language) : null
    const name =
      [label, entry.label == null ? languageName : text(entry.label)]
        .filter((part) => part != null && part !== "")
        .join(", ") || null
    const copyLabel = t("lostcoords.ui.code_block.copy", {
      label: name ?? t("lostcoords.ui.code_block.label"),
    })
    const truncated = maxLines != null && entry.lines > maxLines
    const defaults: Attrs = tabbed
      ? {
          role: "tabpanel",
          id: `${id}-${index}-panel`,
          hidden: index > 0,
          aria: { labelledby: `${id}-${index}-tab` },
          data: { slot: "tabs-panel" },
        }
      : {}
    const region: Attrs = name && !tabbed ? { role: "region", aria: { label: name } } : {}
    return (
      <div
        {...attributes(
          { data: { slot: "code-block-source", truncated: truncated ? true : null } },
          defaults,
          entry.attributes,
        )}
      >
        <div data-slot="code-block-actions">
          {entry.title ? <span data-slot="code-block-title">{entry.title}</span> : null}
          {languageName ? <span data-slot="code-block-language">{languageName}</span> : null}
          <span data-slot="code-block-copy">
            <LcCopyButton label={copyLabel} source={preId} iconOnly size="sm" />
          </span>
        </div>
        <pre {...attributes({ id: preId, tabindex: 0, data: { slot: "code-block-code" } }, region)}>
          <code data-language={language}>{entry.content}</code>
        </pre>
        {truncated ? <div data-slot="code-block-fade" aria-hidden="true" /> : null}
      </div>
    )
  })
  const expand =
    maxLines != null && sources.some((entry) => entry.lines > maxLines) ? (
      <div data-slot="code-block-expand">
        <LcButton
          variant="ghost"
          size="sm"
          block
          aria={{
            expanded: false,
            controls: sources
              .map((_, index) => (tabbed ? `${id}-${index}-code` : `${id}-code`))
              .join(" "),
          }}
          data={{
            action: "lc-code-block#toggle",
            expand_label: t("lostcoords.ui.code_block.expand"),
            collapse_label: t("lostcoords.ui.code_block.collapse"),
          }}
        >
          {t("lostcoords.ui.code_block.expand")}
        </LcButton>
      </div>
    ) : null
  const header = tabbed ? (
    <div data-slot="code-block-header">
      <div role="tablist" aria-label={label as string} data-slot="code-block-tabs">
        {sources.map((entry, index) => (
          <button
            {...attributes({
              type: "button",
              role: "tab",
              id: `${id}-${index}-tab`,
              tabindex: index === 0 ? 0 : -1,
              aria: { selected: index === 0, controls: `${id}-${index}-panel` },
              data: { slot: "tabs-trigger", value: entry.value },
            })}
          >
            {entry.icon ? (
              <LcIconBadge icon={entry.icon as IconName} size={6} aria={{ hidden: true }} />
            ) : null}
            {entry.label}
          </button>
        ))}
      </div>
    </div>
  ) : null
  const root = {
    id,
    class: lcClass("lc-code-block", attached ? "attached" : null),
    data: {
      slot: "code-block",
      controller: tabbed ? "lc-code-block lc-tabs" : "lc-code-block",
      copy: copy === "hover" ? "hover" : null,
      lc_max_lines: maxLines,
    },
  }
  return (
    <div
      {...attributes(root, rest, {
        style: maxLines == null ? null : `--_lc-code-block-lines: ${maxLines}`,
      })}
    >
      {header}
      {bodies}
      {expand}
    </div>
  )
}

export const LcCodeBlock = Object.assign(scoped(CodeBlock), {
  Source: part<LcCodeBlockSourceProps>("LcCodeBlock", "Source"),
})
