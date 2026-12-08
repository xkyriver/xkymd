// Hash routes, so the page works from any static host and survives the
// sign-in redirect:  #/  ·  #/view?p=<path>&h=<heading id>  ·  #/search?q=<text>

export type Route =
  | { view: 'home' }
  | { view: 'note'; path: string; heading: string }
  | { view: 'search'; query: string }

function parse(hash: string): Route {
  const m = /^#\/(view|search)\?(.*)$/.exec(hash)
  if (!m) return { view: 'home' }
  const params = new URLSearchParams(m[2])
  if (m[1] === 'view' && params.get('p')) return { view: 'note', path: params.get('p')!, heading: params.get('h') ?? '' }
  if (m[1] === 'search') return { view: 'search', query: params.get('q') ?? '' }
  return { view: 'home' }
}

export const router = $state<{ route: Route }>({ route: parse(location.hash) })

window.addEventListener('hashchange', () => {
  router.route = parse(location.hash)
})

export function searchHref(query: string): string {
  return '#/search?' + new URLSearchParams({ q: query }).toString()
}

/** Changes the route; `replace` keeps the back button from filling up while typing. */
export function go(hash: string, replace = false): void {
  if (replace) {
    history.replaceState(null, '', hash)
    router.route = parse(hash)
  } else {
    location.hash = hash
  }
}
