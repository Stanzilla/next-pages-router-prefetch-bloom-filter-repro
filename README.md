# Pages Router: `prefetch()` marks the *current page* as an App Router path when `href` and `as` differ

Minimal reproduction for two related defects in the Pages Router client
(`packages/next/src/shared/lib/router/router.ts`) of Next.js. Reproduced with
`next@16.3.3`, `next@16.3.4` and `next@16.4.0-canary.13`.

Upstream: issues [vercel/next.js#98180](https://github.com/vercel/next.js/issues/98180)
and [vercel/next.js#98181](https://github.com/vercel/next.js/issues/98181),
fixes [vercel/next.js#98182](https://github.com/vercel/next.js/pull/98182) (marker
key) and [Stanzilla/next.js `fix/pages-shallow-app-router-marker`](https://github.com/Stanzilla/next.js/tree/fix/pages-shallow-app-router-marker)
(shallow `getRouteInfo`).

1. `Router.prefetch()` evaluates the client router Bloom filter (`_bfl`) against
   the **`as`** path but stores the resulting `{ __appRouter: true }` marker in
   `router.components` under the **`href`** pathname. When `href` and `as`
   differ (the documented "route as modal" pattern, `examples/with-route-as-modal`)
   a Bloom filter false positive on `as` marks the *pages route the user is
   currently on* as an App Router path.
2. `getRouteInfo()` returns any cached `components[route]` entry for a shallow
   navigation without checking that it is route info. The marker from (1) has no
   `Component` and no `props`, so the next shallow navigation renders `_app`
   with `pageProps === undefined` and the page crashes
   (`Cannot destructure property 'title' of 'pageProps' as it is undefined`).

The Bloom filter is on by default as soon as an `app/` directory exists
(`experimental.clientRouterFilter` defaults to `true`). Its false positive rate
is 0.01 % per checked path, and every link hover/touch re-checks a path, so a
large site with many `href !== as` links hits this regularly.

## Layout

| File | Role |
| --- | --- |
| `app/api/{health,version,status}/route.ts` | Static App Router routes. Together with `/_not-found` they are the 4 entries of the static Bloom filter. |
| `pages/players/[name].tsx` | Dynamic pages route with shallow tab links and "room" links whose `href` is the current route pattern and whose `as` is `/room/<id>/scoreboard`. |
| `pages/index.tsx` | Same setup on a static pages route (`/`). Shows the second symptom: a full reload instead of a crash. |
| `pages/room/[id]/scoreboard.tsx` | A real pages route. Every `/room/<id>/scoreboard` URL is a pages URL, never an App Router URL. |
| `pages/_app.tsx` | A common custom `_app` that reads `pageProps.title`. |
| `scripts/find-collision.mjs` | Reads the Bloom filter that `next build` inlined into the router chunk and brute-forces a `/room/<uuid>/scoreboard` path that is a false positive. |
| `lib/collision.json` | The colliding id found by the script (`00000000-0000-4000-8000-000000000c4c`) and a control id that does not collide. |

The Bloom filter only depends on the App Router paths, so the colliding id is
stable for this repository. Run `pnpm find-collision` after a build to verify
it or to regenerate it after changing the `app/` directory.

## Steps

```bash
pnpm install
pnpm build
pnpm start
```

Prefetching is disabled in `next dev`, so a production build is required.

### Crash (dynamic pages route)

1. Open <http://localhost:3000/players/alice>.
2. In the console run `window.beforeNav = 1` and note
   `window.next.router.components['/players/[name]']` is real route info
   (`Component`, `props`, ...).
3. Hover the link **Room 00000000-0000-4000-8000-000000000c4c**. Do not click.
   `onMouseEnter` calls `router.prefetch(href, as)`. `_bfl` reports the `as`
   path `/room/00000000-0000-4000-8000-000000000c4c/scoreboard` as an App
   Router path (false positive) and the router writes
   `components['/players/[name]'] = { __appRouter: true }`, replacing the
   cached route info of the page you are on.
4. Click the tab **stats** (a normal `<Link shallow>` to `/players/alice?tab=stats`).

Current: the page turns into "Application error: a client-side exception has
occurred", the console shows
`TypeError: Cannot destructure property 'title' of 'n' as it is undefined.`
and `window.beforeNav` is still `1` (no navigation happened, the client
crashed). The `prefetch={false}` variant of the link behaves the same because
`prefetch={false}` only disables the viewport prefetch, not the hover/touch
prefetch.

Expected: a shallow client-side navigation. The URL changes to
`/players/alice?tab=stats`, the page keeps rendering and `window.beforeNav`
stays `1`. (The "Active tab" text comes from `getServerSideProps` and does not
change on a shallow navigation, that is expected.) Hovering the control link
**Room 00000000-0000-4000-8000-000000000000** and then clicking a tab shows
this behaviour.

Clicking the colliding room link itself is fine in both cases: the Bloom filter
match makes the router hard-navigate to `/room/<id>/scoreboard`, which is a
real pages route and renders.

### Full reload (static pages route)

1. Open <http://localhost:3000/>, run `window.beforeNav = 1`.
2. Hover **Room 00000000-0000-4000-8000-000000000c4c**, then click tab **b**.

Current: `components['/'] = { __appRouter: true }`, `change()` finds the
marker under the `href` pathname and performs a hard navigation to `/?tab=b`;
`window.beforeNav` is `undefined` afterwards.

Expected: shallow client-side navigation.

## Why the two code paths differ

`change()` looks the marker up with the concrete `href` pathname
(`/players/alice`), but for a dynamic route `prefetch()` stored it under the
pattern that `router.pathname` returns (`/players/[name]`). The hard-navigation
guard therefore misses, `getRouteInfo('/players/[name]')` finds the marker via
the shallow early return and hands it to `_app` as if it were route info. On a
static route both keys are `/`, so the guard fires and hard navigates instead.

## Relevant source (canary)

- `Router.prefetch`: `_bfl(asPath, resolvedAs, ...)` then
  `this.components[urlPathname] = { __appRouter: true }` where `urlPathname`
  is `parseRelativeUrl(url).pathname` of the **href**.
- `Router.change`: `if (this.components[pathname]?.__appRouter) handleHardNavigation(...)`
  keyed by the **href** pathname.
- `Router.getRouteInfo`: `if (routeProps.shallow && existingInfo && this.route === route) return existingInfo`.
- `next/link`: `onMouseEnter` and `onTouchStart` call `prefetch(router, href, as, ...)`
  regardless of the `prefetch` prop.
