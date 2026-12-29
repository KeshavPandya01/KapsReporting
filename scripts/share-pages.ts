// Makes one tiny page per story in dist/s/. Chat apps read the headline from it, and people are sent on to the app.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fromLive, fromStory, type Post } from '../src/post.ts'
import type { LiveItem } from '../src/content/live.ts'
import { page } from './lib/share.ts'

const dist = new URL('../dist/', import.meta.url)
const read = (f: string) => { const u = new URL(`content/${f}`, dist); return existsSync(u) ? JSON.parse(readFileSync(u, 'utf8')) : undefined }
const posts: Post[] = (read('index.json').days as string[]).flatMap((d) => read(`${d}.json`).stories.map((s: never) => fromStory(s, d)))
for (const f of ['live.json', 'older.json']) for (const i of (read(f)?.items ?? []) as LiveItem[]) { const p = fromLive(i); if (p) posts.push(p) }
mkdirSync(new URL('s/', dist), { recursive: true })
for (const p of posts) writeFileSync(new URL(`s/${p.id}.html`, dist), page(p, process.env.SITE_URL))
console.log(`${posts.length} share pages`)
