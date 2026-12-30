import { plain } from './feeds.ts'

/** The words of a news page. Many sites also use <article> for small "related story" boxes, so a short one isn't trusted. */
export function mainText(page: string, max = 14_000): string {
  const html = page.replace(/<(script|style|nav|footer|header|svg|aside|form)[\s\S]*?<\/\1>/gi, ' ')
  const inside = plain(html.match(/<article[\s\S]*<\/article>/i)?.[0] ?? '', max)
  return inside.length >= 1_500 ? inside : plain(html, max)
}
