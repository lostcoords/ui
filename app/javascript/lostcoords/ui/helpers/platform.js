// Whether the reader is on an Apple platform, where ⌘ stands for Ctrl and modifiers are symbols.
export const APPLE = /mac|iphone|ipad|ipod/i.test(
  globalThis.navigator?.userAgentData?.platform ||
    globalThis.navigator?.platform ||
    globalThis.navigator?.userAgent ||
    "",
)

// Marks the page html[data-lc-platform="apple"] on Apple platforms, which shows lc_kbd's Apple
// names (⌘ K, not Ctrl K). <html> lasts through Turbo visits, so one mark serves every page.
// `import "lostcoords/ui"` calls markPlatform; a host that knows the platform from the request can
// render the attribute itself, and the mark is then already there before the first paint.
export function markPlatform() {
  if (APPLE && document.documentElement.dataset.lcPlatform !== "apple")
    document.documentElement.dataset.lcPlatform = "apple"
}
