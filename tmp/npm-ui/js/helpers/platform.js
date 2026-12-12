export const APPLE = /mac|iphone|ipad|ipod/i.test(
  globalThis.navigator?.userAgentData?.platform ||
    globalThis.navigator?.platform ||
    globalThis.navigator?.userAgent ||
    "",
)

export function markPlatform() {
  if (APPLE && document.documentElement.dataset.lcPlatform !== "apple")
    document.documentElement.dataset.lcPlatform = "apple"
}
