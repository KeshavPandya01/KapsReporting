const COMMON = new Set('about after against another attack attackers attacks because before being below breach breached confirms could data critical customers exploited exploit found from hackers into just more most much news open other over package packages released report reported says security service services should show software some stolen than that their them they this user users using version vulnerability vulnerabilities flaw flaws what when where which while will with without without your online source model models code malicious'.split(' '))
export const words = (title: string) => new Set((title.toLowerCase().match(/[a-z][a-z0-9.+-]{3,}/g) ?? []).map((w) => w.replace(/[.'-]+$/, '')).filter((w) => !COMMON.has(w)))

/** Stories that share at least two telling words are probably about the same thing. */
export function related<T extends { id: string; name: string }>(name: string, id: string, all: T[], max = 4): T[] {
  const mine = words(name)
  return all.filter((x) => x.id !== id)
    .map((x) => ({ x, n: [...words(x.name)].filter((w) => mine.has(w)).length }))
    .filter(({ n }) => n >= 2).sort((a, b) => b.n - a.n).slice(0, max).map(({ x }) => x)
}
