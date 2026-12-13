// What turns a core function, button(props, content), into a tsf component. The core takes the kit's
// snake_case option names and its own Html; tsf takes camelCase props and its own Html, so the wrapper
// renames the options it knows, moves tsf's Html across in both directions, and leaves attributes alone.
import * as core from "@lostcoords/ui/html"
import { Html, raw } from "tsf/jsx-runtime"

/** What a tsf element can hold. */
export type Child = Html | string | number | bigint | boolean | null | undefined | readonly Child[]

type CamelKey<S extends string> = S extends `${infer Head}_${infer Tail}`
  ? `${Head}${Capitalize<CamelKey<Tail>>}`
  : S

/** A core props type with the kit's snake_case options as camelCase. */
export type Camel<T> = { [K in keyof T as K extends string ? CamelKey<K> : K]: T[K] }

/** A builder as a tsf template sees it: the parts take camelCase props, required where the part's type has a required one, and return tsf's Html. */
export type Builder<B> = {
  [K in keyof B]: B[K] extends (...args: infer A) => infer O
    ? (...args: PartArguments<A>) => O extends core.Html ? Html : O
    : B[K]
}

/** A part's arguments: its props as camelCase, then its content. */
type PartArguments<A extends unknown[]> = A extends [props: infer P, ...rest: infer R]
  ? [props: Camel<P>, ...rest: PartRest<R>]
  : A extends [props?: infer P, ...rest: infer R]
    ? [props?: Camel<NonNullable<P>>, ...rest: PartRest<R>]
    : A

/** A part's content: what a tsf template holds, or a block that gets the part's own builder (a nav list's group yields the list's). */
type PartContent<T> =
  Extract<T, (builder: any) => any> extends (builder: infer B) => any
    ? unknown extends B
      ? Child | (() => Child)
      : string extends keyof B
        ? Child | ((attributes: B) => Child)
        : Child | ((builder: Builder<B>) => Child)
    : Child

type PartRest<R extends unknown[]> = R extends [] ? [] : [content?: PartContent<R[0]>, ...rest: any[]]

type Content<T> =
  Extract<T, (builder: any) => any> extends (builder: infer B) => any
    ? Child | ((builder: Builder<B>) => Child)
    : Child

/** A kit component as a tsf one. A is the names that mean an option under another name, such as href for url. */
export type Component<F extends (props: any, content?: any, host?: any) => core.Html, A extends string = never> = (
  props: Camel<Parameters<F>[0]> & { [K in A]?: string } & { children?: Content<Parameters<F>[1]> } & HostProp<F>,
) => Html

/** A component that reads the page's path, query or emoji catalog (lcTable, lcEmojiPicker) takes them as host, for this render; connectHost sets them for all. */
type HostProp<F extends (...args: any) => any> = 3 extends Parameters<F>["length"] ? { host?: Parameters<F>[2] } : unknown

type Names = ReadonlyMap<string, string>

/** An error the core raised, as TSX says it: LcButton has no iconPostion prop; did you mean iconPosition="end"? */
function inTsx(error: unknown): unknown {
  if (error instanceof core.KitError) return new core.KitError(error.tsx, error.tsx)
  if (error instanceof TypeError) return new core.KitError(core.respell(error.message), core.respell(error.message))
  return error
}

/** Calls render, and speaks TSX if it throws. */
function speakingTsx<T>(render: () => T): T {
  try {
    return render()
  } catch (error) {
    throw inTsx(error)
  }
}

/** Moves a value from tsf to the core: tsf's Html becomes the core's, and a function gets what it is called with moved too. */
function toCore(value: unknown, names: Names): unknown {
  if (value instanceof Html) return core.raw(value.value)
  if (Array.isArray(value)) return value.map((item) => toCore(item, names))
  if (typeof value === "function")
    return (...args: unknown[]) => toCore(value(...args.map((arg) => builder(arg, names))), names)
  if (value !== null && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype)
    return Object.fromEntries(Object.entries(value).map(([name, item]) => [name, toCore(item, names)]))
  return value
}

/** What the core made, as tsf's Html. */
const fromCore = (value: unknown): unknown => (value instanceof core.Html ? raw(value.value) : value)

/** The props with the kit's names: a camelCase option, or an alias, becomes the snake_case name. */
function rename(props: Record<string, unknown>, names: Names) {
  return Object.fromEntries(
    Object.entries(props).map(([name, value]) => [names.get(name) ?? name, toCore(value, names)]),
  )
}

/** A builder the core yields to a block, with its parts taking what tsf gives and returning what tsf renders. */
function builder(given: unknown, names: Names): unknown {
  if (given === null || typeof given !== "object") return given
  return new Proxy(given, {
    get(target, key) {
      const part = Reflect.get(target, key, target)
      if (typeof part !== "function") return part
      return (props: Record<string, unknown> = {}, ...rest: unknown[]) =>
        speakingTsx(() =>
          fromCore(part.call(target, rename(props, names), ...rest.map((item) => toCore(item, names)))),
        )
    },
  })
}

/**
 * A tsf component from a core function. `options` is the kit's snake_case option names of its helper
 * and its parts, which the wrapper accepts as camelCase; `aliases` maps a prop to the option it means.
 */
export function wrap<F extends (props: any, content?: any, host?: any) => core.Html, A extends string = never>(
  render: F,
  options: readonly string[] = [],
  aliases: Record<A, string> = {} as Record<A, string>,
): Component<F, A> {
  const names = new Map<string, string>([
    ...options.map((option) => [option.replace(/_(\w)/g, (_, letter: string) => letter.toUpperCase()), option] as const),
    ...Object.entries<string>(aliases),
  ])
  const component = ({ children, host, ...props }: Record<string, unknown>) =>
    speakingTsx(() => raw(render(rename(props, names), toCore(children, names), host).value))
  return component as unknown as Component<F, A>
}

/**
 * A core function that returns attributes, not markup (lcMenuTriggerAttributes): the same props as
 * camelCase, and the attributes to spread on your own element.
 */
export function wrapAttributes<P, R>(
  attributes: (props: P) => R,
  options: readonly string[] = [],
): (props: Camel<P>) => R {
  const names = new Map(options.map((option) => [option.replace(/_(\w)/g, (_, letter: string) => letter.toUpperCase()), option] as const))
  return ((props: Record<string, unknown>) =>
    speakingTsx(() => attributes(rename(props, names) as P))) as (props: Camel<P>) => R
}
