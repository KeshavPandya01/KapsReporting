const COMMON = new Set('about after against another attack attackers attacks because before being below breach breached confirms could data critical customers exploited exploit found from hackers into just more most much news open other over package packages released report reported says security service services discloses rotate credentials asks urges company companies offline should show software some stolen than that their them they this user users using version vulnerability vulnerabilities flaw flaws what when where which while will with without your online source model models code malicious'.split(' '))
export const words = (title: string) => new Set((title.toLowerCase().match(/[a-z][a-z0-9.+-]{3,}/g) ?? []).map((w) => w.replace(/[.'-]+$/, '')).filter((w) => !COMMON.has(w)))

/** Two headlines about the same event: three telling words in common, or two that make up half of the shorter one. */
export function alike(a: string, b: string): boolean {
  const x = words(a), y = words(b)
  const n = [...x].filter((w) => y.has(w)).length
  return n >= 3 || (n === 2 && Math.min(x.size, y.size) <= 3)
}

export function related<T extends { id: string; headline: string }>(me: T, all: T[], max = 4): T[] {
  const mine = words(me.headline)
  return all.filter((x) => x.id !== me.id).map((x) => ({ x, n: [...words(x.headline)].filter((w) => mine.has(w)).length }))
    .filter(({ n }) => n >= 2).sort((a, b) => b.n - a.n).slice(0, max).map(({ x }) => x)
}
