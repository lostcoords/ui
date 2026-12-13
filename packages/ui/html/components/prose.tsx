/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { attributes, lcClass } from "../attributes.ts"
import type { ProseProps } from "../generated/types.ts"
import { type Child, type Html, h, raw, render } from "../jsx.ts"
import { parse } from "../spec.ts"

/** Gives each h2, h3 and h4 with an id its own anchor link, as lc_anchor_headings does. */
function anchorHeadings(html: string): string {
  return html.replace(
    /<(h[234])(\s[^>]*?\bid="([^"]*)"[^>]*)>([\s\S]*?)<\/\1>/g,
    (whole, tag: string, open: string, id: string, inner: string) => {
      if (/<a\b[^>]*\bclass="[^"]*\blc-anchor\b/.test(inner)) return whole
      const marked = /\bclass="/.test(open)
        ? open.replace(/\bclass="([^"]*)"/, 'class="$1 lc-anchor-target"')
        : `${open} class="lc-anchor-target"`
      return `<${tag}${marked}><a href="#${id}" class="lc-anchor" data-slot="heading-anchor">${inner}</a></${tag}>`
    },
  )
}

/** Long-form text: paragraphs, headings, lists and the rest as rendered Markdown produces them. */
export function lcProse(props: ProseProps = {}, content?: Child): Html {
  const [{ size, tone, anchors }, rest] = parse("prose", "lc_prose", props)
  const body = anchors && content != null ? raw(anchorHeadings(render(content))) : content
  return (
    <div
      {...attributes(
        {
          class: lcClass("lc-prose", size === "body" ? null : size, tone === "muted" ? null : tone),
          data: { slot: "prose" },
        },
        rest,
      )}
    >
      {body}
    </div>
  )
}
