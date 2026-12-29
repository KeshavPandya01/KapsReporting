// Reads every source in lib/sources.ts and saves everything from the last 24 hours to inbox/.
// These are leads, not stories: someone still has to check and write them (docs/editor.md).
import { mkdirSync, writeFileSync } from 'node:fs'
import { parseFeed, recent, type Item } from './lib/feeds.ts'
import { each, read, reason, sourcesSince } from './lib/sources.ts'

const hours = Number(process.argv[2] ?? 24)
if (!(hours > 0)) { console.error('Usage: npm run collect -- [hours]'); process.exit(1) }
const now = new Date()
const since = new Date(now.getTime() - hours * 3_600_000)

const sources = sourcesSince(since)

const failed: string[] = []
const found: Item[] = []
await each(sources, async ({ name, official, url, parse = parseFeed }) => {
  try { found.push(...parse(await read(url)).map((i) => ({ source: name, official, ...i }))) }
  catch (e) { failed.push(`${name}: ${reason(e)}`) }
})

const items = recent(found, now, hours)
const dir = new URL('../inbox/', import.meta.url)
mkdirSync(dir, { recursive: true })
const file = `${now.toISOString().slice(0, 10)}.json`
writeFileSync(new URL(file, dir), JSON.stringify({ collected: now.toISOString(), hours, failed, items }, null, 2) + '\n')

for (const { name } of sources) {
  const mine = items.filter((i) => i.source === name)
  if (mine.length) console.log(`\n${name} (${mine.length})\n${mine.slice(0, 6).map((i) => `  ${i.title.slice(0, 110)}`).join('\n')}`)
}
console.log(`\n${items.length} leads from ${sources.length - failed.length} of ${sources.length} sources, saved to inbox/${file}`)
if (failed.length) console.error(`Could not read:\n  ${failed.join('\n  ')}`)
if (failed.length === sources.length) process.exit(1)
