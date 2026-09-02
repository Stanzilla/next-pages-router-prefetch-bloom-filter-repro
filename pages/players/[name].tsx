import type { GetServerSideProps } from 'next'
import Link from 'next/link'
import { useRouter } from 'next/router'
import collision from '../../lib/collision.json'

type Props = { title: string; name: string; tab: string; renderedAt: string }

export const getServerSideProps: GetServerSideProps<Props> = async ({ params, query }) => ({
  props: {
    title: `Player ${params!.name}`,
    name: String(params!.name),
    tab: typeof query.tab === 'string' ? query.tab : 'overview',
    renderedAt: new Date().toISOString(),
  },
})

export default function Player({ title, name, tab, renderedAt }: Props) {
  const router = useRouter()
  // "Route as modal" pattern: the href keeps the current page route
  // (router.pathname is the route *pattern*, "/players/[name]"), the `as`
  // shows a pretty URL. Next.js ships this pattern in examples/with-route-as-modal.
  const modalHref = (id: string) => ({
    pathname: router.pathname,
    query: { ...router.query, modal: id },
  })

  return (
    <main style={{ fontFamily: 'sans-serif', padding: 24 }}>
      <h1>{title}</h1>
      <p>
        Server rendered at <code>{renderedAt}</code>. Active tab: <b id="tab">{tab}</b>
      </p>
      <nav style={{ display: 'flex', gap: 12 }}>
        {['overview', 'stats', 'history'].map((t) => (
          <Link key={t} id={`tab-${t}`} href={`/players/${name}?tab=${t}`} shallow>
            {t}
          </Link>
        ))}
      </nav>
      <h2>Room links (href = current route pattern, as = pretty URL)</h2>
      <ul>
        <li>
          <Link id="room-colliding" href={modalHref(collision.collidingId)} as={`/room/${collision.collidingId}/scoreboard`} shallow>
            Room {collision.collidingId} (as-path collides with the Bloom filter)
          </Link>
        </li>
        <li>
          <Link id="room-colliding-noprefetch" href={modalHref(collision.collidingId)} as={`/room/${collision.collidingId}/scoreboard`} shallow prefetch={false}>
            Same room, prefetch={'{false}'} (does not help: hover still prefetches)
          </Link>
        </li>
        <li>
          <Link id="room-safe" href={modalHref(collision.safeId)} as={`/room/${collision.safeId}/scoreboard`} shallow>
            Room {collision.safeId} (no collision, control)
          </Link>
        </li>
      </ul>
      <p>
        Debug: <code>window.next.router.components[&quot;{router.pathname}&quot;]</code>
      </p>
    </main>
  )
}
