// Refuses invalid news, then lists the editions for the app, newest first.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { z } from 'zod'
import { edition } from '../src/content/schema.ts'

const dir = new URL('../public/content/', import.meta.url)
const files = readdirSync(dir).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort()
let bad = files.length === 0
if (bad) console.error('No editions found.')
for (const f of files) {
  const r = edition.safeParse(JSON.parse(readFileSync(new URL(f, dir), 'utf8')))
  if (!r.success) { bad = true; console.error(`${f}\n${z.prettifyError(r.error)}`) }
  else if (`${r.data.date}.json` !== f) { bad = true; console.error(`${f}: the date inside is ${r.data.date}`) }
  else console.log(`${f}: ${r.data.stories.length} stories, ok`)
}
if (bad) process.exit(1)
const next = JSON.stringify({ days: files.map((f) => f.replace('.json', '')).reverse() }) + '\n'
const index = new URL('index.json', dir)
let old = ''
try { old = readFileSync(index, 'utf8') } catch { /* first run */ }
if (old !== next) writeFileSync(index, next)
