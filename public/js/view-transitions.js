// NOT READ TO USE
/**
 * Helper: Matches a URL string against the RouteMap and returns the route name.
 */
function getRouteName(url, map) {
  if (!url) return ""

  const url = new URL(url)

  for (const [name, patternStr] of Object.entries(map)) {
    const pattern = new URLPattern(patternStr, window.location.origin)
    if (pattern.test(url)) return name
  }

  return ""
}

/**
 * Installs listeners for 'pageswap' and 'pagereveal' to automatically
 * set 'from-<name>' and 'to-<name>' types on the active ViewTransition.
 *
 * @param routeMap - Dictionary of route names to URLPattern strings.
 */
export function useAutoTypes(routeMap) {
  if (typeof window === "undefined" || !("ViewTransition" in window)) return

  // 1. OUTGOING (Page Swap)
  window.addEventListener("pageswap", e => {
    if (!e.viewTransition) return

    const currentUrl = window.location.href
    const nextUrl = e.activation?.entry?.url

    const fromName = getRouteName(currentUrl, routeMap)
    const toName = getRouteName(nextUrl, routeMap)

    if (fromName) e.viewTransition.types.add(`from-${fromName}`)
    if (toName) e.viewTransition.types.add(`to-${toName}`)

    return null
  })

  // 2. INCOMING (Page Reveal)
  window.addEventListener("pagereveal", e => {
    if (!e.viewTransition) return

    const fromUrl = window.navigation?.activation?.from?.url
    const currentUrl = window.location.href

    const fromName = getRouteName(fromUrl, routeMap)
    const toName = getRouteName(currentUrl, routeMap)

    if (fromName) e.viewTransition.types.add(`from-${fromName}`)
    if (toName) e.viewTransition.types.add(`to-${toName}`)

    return null
  })
}
