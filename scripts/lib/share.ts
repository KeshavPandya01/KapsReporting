const safe = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

export function page(p: { id: string; headline: string; summary: string }, site?: string): string {
  if (!/^[a-z0-9-]+$/.test(p.id)) throw new Error(`Unsafe story id: ${p.id}`)
  const to = `../#${p.id}`, title = safe(p.headline), text = safe(p.summary.slice(0, 200))
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title><meta name="description" content="${text}"><meta property="og:type" content="article"><meta property="og:site_name" content="Kaps Reporting">
<meta property="og:title" content="${title}"><meta property="og:description" content="${text}">${site ? `<meta property="og:url" content="${safe(site)}s/${p.id}.html"><meta property="og:image" content="${safe(site)}icon-512.png">` : ''}<meta name="twitter:card" content="summary">
<meta http-equiv="refresh" content="0; url=${to}"><style>body{background:#14161b;color:#eceef1;font:17px/1.5 sans-serif;padding:24px}a{color:inherit}</style></head>
<body><a href="${to}">${title}</a><script>location.replace(${JSON.stringify(to)})</script></body></html>
`
}
