// The types of testing.mjs (@lostcoords/ui/testing). A page is Playwright's Page.
import type { Page } from "playwright-core"

/** Check rendered text, overflow, nested scrolling and (on coarse pointers) touch targets. */
export function assertScreenLayout(page: Page, options?: { scope?: string; touch?: boolean }): Promise<void>

type PageResourceKind = "scripts" | "stylesheets" | "images" | "fonts" | "other"

export type PageBudget = {
  /** The page's HTML as the server sent it, uncompressed (100,000). */
  htmlBytes?: number | null | false
  /** Elements in the loaded document (1,400). */
  elements?: number | null | false
  /** Stimulus controllers the page names in data-controller (50). */
  controllers?: number | null | false
  /** The layout shift score while the page loaded, to three decimals (0). */
  cls?: number | null | false
  /** Tasks of 50 ms or more while the page loaded (0): the one measure that depends on the machine. */
  longTasks?: number | null | false
  /** Nothing keeps Back from a cache (true). */
  back?: boolean | null
  /** The largest image in the first screen has fetchpriority="high" and no loading="lazy" (true). */
  largestImage?: boolean | null
  /** The page work budget: true, false, or its options. */
  work?: boolean | null | WorkBudget
  /** Encoded bytes for same-origin HTTP(S) resources on a cold load. Use {} to measure without limits. */
  resources?: Partial<Record<PageResourceKind, number>> | null | false
  /** Full navigation to observe for a resource budget. Await any app-specific readiness here. */
  navigate?: () => Promise<unknown>
  /** Which scripts are the app's, for the work budget's blame. */
  app?: RegExp | ((url: string) => boolean)
}

export type PageMeasures = {
  htmlBytes: number
  elements: number
  controllers: number
  cls: number
  longTasks: number
  largestImage?: string | null
  resources?: Record<PageResourceKind, { bytes: number; requests: number }> & {
    crossOriginRequests: number
  }
}

export type WorkBudget = {
  /** The most elements a node added to the page may restyle (10). */
  newNode?: number
  /** Frames of `frames` that may restyle anything when nothing animates (5). */
  atRest?: number
  frames?: number
  app?: RegExp | ((url: string) => boolean)
  /** A selector for what a script of the page animates itself. */
  animating?: string
}

export type Work = {
  elements: number
  forced: boolean
  kit: boolean
  app: boolean
  where: string
  by: string
  causes: string[]
}

export const PAGE_BUDGET: Required<Omit<PageBudget, "app" | "navigate">>

/** Compare selected viewport edges of shared elements before and after a visit. */
export function assertSharedLayout(
  page: Page,
  navigate: () => Promise<unknown>,
  options?: {
    /** Defaults to left, right and top of the direct lc-page header. */
    anchors?: Record<string, readonly ("left" | "right" | "top" | "bottom")[]>
    /** Maximum difference in CSS pixels (1). */
    tolerance?: number
  },
): Promise<void>

/** Holds selected anchors and scroll offsets steady across an in-place interaction. */
export function assertStableLayout(
  page: Page,
  action: () => Promise<unknown>,
  options: {
    /** One selector per stable anchor, each matching one rendered element. */
    elements: string[]
    /** Wait for an observable result of the action while sampling continues. */
    settle?: () => Promise<unknown>
    /** Maximum change on either axis, in CSS pixels (1). */
    tolerance?: number
    /** Include a scroll container as well as the page, or pass false to allow scroll. */
    scroll?: string | false
  },
): Promise<void>

/** Holds the loaded page to its budgets in Chromium; throws one line per measure over. */
export function assertPage(page: Page, budget?: PageBudget): Promise<PageMeasures>
/** Adds a node to the page in five ways and watches it at rest; throws when it restyles more than the budget. */
export function assertPageWork(page: Page, budget?: WorkBudget): Promise<void>
/** Runs action and throws when scripts force more layouts than `layouts` (0), or a restyle reaches more than `restyled` elements. */
export function assertWork(
  page: Page,
  action: () => Promise<unknown>,
  budget?: { layouts?: number; restyled?: number; app?: RegExp | ((url: string) => boolean); animating?: string },
): Promise<void>
/** The restyles and layouts on the main thread while action runs. */
export function traceWork(
  page: Page,
  action: () => Promise<unknown>,
  options?: { app?: RegExp | ((url: string) => boolean) },
): Promise<{ restyles: Work[]; layouts: Work[] }>
/** Waits until the page has drawn `count` frames. */
export function waitForFrames(page: Page, count: number): Promise<void>
/** Waits until every behaviour the page's markup has asked for so far has started. `entry` is the module that exports `started`, for a bundled page. */
export function started(page: Page, options?: { entry?: string }): Promise<void>
/** Waits until every animation and transition inside `selector` (the page) has finished. */
export function settled(page: Page, selector?: string): Promise<void>

/** Check the current keyboard outline. Use target for a separate ring owner. */
export function assertFocusRing(page: Page, options?: { target?: string } | { scope: string }): Promise<void>

/** Press Tab through the page, open modal or named container and check each outline. */
export function assertTabWalk(page: Page, options?: { scope?: string }): Promise<void>
