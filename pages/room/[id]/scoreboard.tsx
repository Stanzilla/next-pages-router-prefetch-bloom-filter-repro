import type { GetServerSideProps } from 'next'

// A real Pages Router route. Every `/room/<id>/scoreboard` URL in this repo is
// served by this file, so the client router filter must never report it as an
// App Router path.
type Props = { title: string; id: string }

export const getServerSideProps: GetServerSideProps<Props> = async ({ params }) => ({
  props: { title: `Room ${params!.id}`, id: String(params!.id) },
})

export default function Scoreboard({ id }: Props) {
  return <main style={{ fontFamily: 'sans-serif', padding: 24 }}>Scoreboard for room {id} (pages/room/[id]/scoreboard.tsx)</main>
}
