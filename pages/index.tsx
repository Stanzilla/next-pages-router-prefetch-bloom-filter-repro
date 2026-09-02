import type { GetServerSideProps } from 'next'
import Link from 'next/link'
import collision from '../lib/collision.json'

type Props = { title: string; tab: string }

export const getServerSideProps: GetServerSideProps<Props> = async ({ query }) => ({
  props: { title: 'Home', tab: typeof query.tab === 'string' ? query.tab : 'a' },
})

export default function Home({ tab }: Props) {
  return (
    <main style={{ fontFamily: 'sans-serif', padding: 24 }}>
      <h1>Home (static route "/")</h1>
      <p>
        Active tab: <b id="tab">{tab}</b>. Open <Link href="/players/alice">/players/alice</Link> for the
        dynamic-route variant (crash instead of reload).
      </p>
      <nav style={{ display: 'flex', gap: 12 }}>
        <Link id="tab-a" href="/?tab=a" shallow>a</Link>
        <Link id="tab-b" href="/?tab=b" shallow>b</Link>
      </nav>
      <ul>
        <li>
          <Link id="room-colliding" href={`/?modal=${collision.collidingId}`} as={`/room/${collision.collidingId}/scoreboard`} shallow>
            Room {collision.collidingId} (as-path collides with the Bloom filter)
          </Link>
        </li>
      </ul>
    </main>
  )
}
