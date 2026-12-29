const words = (t: string) => t.toLowerCase().replace(/[’‘]/g, "'").match(/[a-z0-9']+/g) ?? []
const numbers = (t: string) => (t.replace(/(\d),(?=\d{3}\b)/g, '$1').match(/\d+(?:\.\d+)*/g) ?? [])

/** Simple checks that need no judgement: numbers must come from the article, and sentences must not. */
export function plainProblems(draft: string, article: string): string[] {
  const known = new Set(numbers(article))
  const invented = [...new Set(numbers(draft))].filter((n) => n.length > 1 && !known.has(n))
  const source = ` ${words(article).join(' ')} `, mine = words(draft), copied: string[] = []
  for (let i = 0; i + 14 <= mine.length; i++) {
    const run = mine.slice(i, i + 14).join(' ')
    if (source.includes(` ${run} `)) { copied.push(run); i += 13 }
  }
  return [...invented.map((n) => `The number ${n} is not in the article.`), ...copied.map((c) => `Copied word for word: "${c}". Say it in your own words.`)]
}
