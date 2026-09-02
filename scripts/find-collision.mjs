// Reads the client router Bloom filters that `next build` inlined into the
// router chunk, re-implements Next.js' hashing (packages/next/src/shared/lib/bloom-filter.ts)
// and searches for a `/room/<uuid>/scoreboard` path that is a false positive of
// the *static* filter. Writes the result to lib/collision.json.
//
// The filter only depends on the App Router paths, so rebuilding after this
// script wrote the file yields the same filter.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const chunksDir = join(process.cwd(), '.next', 'static', 'chunks')
const filterRe = /\{numItems:(\d+),errorRate:([0-9.e-]+),numBits:(\d+),numHashes:(\d+),bitArray:\[([01,]*)\]\}/g

function murmurhash2(str) {
  let h = 0
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i)
    h = Math.imul(h ^ c, 0x5bd1e995)
    h ^= h >>> 13
    h = Math.imul(h, 0x5bd1e995)
  }
  return h >>> 0
}
const contains = (f, item) => {
  for (let i = 1; i <= f.numHashes; i++) {
    if (!f.bitArray[murmurhash2(`${item}${i}`) % f.numBits]) return false
  }
  return true
}

const filters = []
for (const file of readdirSync(chunksDir)) {
  if (!file.endsWith('.js')) continue
  const src = readFileSync(join(chunksDir, file), 'utf8')
  for (const m of src.matchAll(filterRe)) {
    filters.push({
      file,
      numItems: +m[1],
      errorRate: +m[2],
      numBits: +m[3],
      numHashes: +m[4],
      bitArray: m[5].split(',').map(Number),
    })
  }
}
if (filters.length === 0) {
  console.error('No Bloom filter found in .next/static/chunks. Run `next build` first.')
  process.exit(1)
}
// The static filter is emitted first, the dynamic one second.
const [staticFilter, dynamicFilter] = filters
console.log(`static filter: ${staticFilter.numItems} items, ${staticFilter.numBits} bits, ${staticFilter.numHashes} hashes (in ${staticFilter.file})`)
if (dynamicFilter) console.log(`dynamic filter: ${dynamicFilter.numItems} items, ${dynamicFilter.numBits} bits, ${dynamicFilter.numHashes} hashes`)
for (const p of ['/api/health', '/api/version', '/api/status', '/_not-found']) {
  console.log(`  static contains ${p}: ${contains(staticFilter, p)}`)
}

const uuid = (n) => {
  const h = n.toString(16).padStart(32, '0')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20)}`
}
let collidingId = null
let tested = 0
for (let n = 1; n < 5_000_000 && !collidingId; n++) {
  tested++
  const id = uuid(n)
  if (contains(staticFilter, `/room/${id}/scoreboard`)) collidingId = id
}
if (!collidingId) {
  console.error('No collision found')
  process.exit(1)
}
const safeId = '00000000-0000-4000-8000-000000000000'
console.log(`\nfalse positive after ${tested} candidates: /room/${collidingId}/scoreboard`)
console.log(`control (no collision): /room/${safeId}/scoreboard -> ${contains(staticFilter, `/room/${safeId}/scoreboard`)}`)
writeFileSync(join(process.cwd(), 'lib', 'collision.json'), JSON.stringify({ collidingId, safeId }, null, 2) + '\n')
console.log('wrote lib/collision.json')
