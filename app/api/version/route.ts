// A static App Router route handler. Its path ("/api/version") is one of the
// entries of the client router Bloom filter that Next.js ships to the
// Pages Router client.
export function GET(): Response {
  return Response.json({ route: '/api/version' })
}
