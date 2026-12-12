// @lostcoords/ui/html: the kit's markup in TypeScript. One function per component, `button(props, content)`,
// writes the same HTML the Ruby helper does (spec/cases holds both to it).
export { type Attrs, attributes, classNames, flat, lcClass, merge } from "./attributes.ts"
export * from "./components/button.tsx"
export * from "./components/glass.tsx"
export * from "./components/icon.tsx"
export * from "./components/spinner.tsx"
export type * from "./generated/types.ts"
export { type Child, escapeHtml, Fragment, Html, h, raw } from "./jsx.ts"
export { normalize } from "./normalize.ts"
export { type Attributes, parse, state } from "./spec.ts"
export { linkTo } from "./support.tsx"
export { locale, type Translate, t, translator } from "./translate.ts"
