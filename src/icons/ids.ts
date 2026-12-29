/** Logos with real artwork. Plain data, so the content checker can use it without a bundler. */
export const LOGOS = [
  'python', 'npm', 'azure', 'nodejs', 'react', 'typescript', 'javascript', 'go', 'docker', 'kubernetes',
  'gitlab', 'postgresql', 'mongodb', 'redis', 'java', 'kotlin', 'php', 'ruby', 'googlecloud', 'linux',
  'chrome', 'firefox', 'vuejs', 'angular', 'svelte', 'git', 'bun', 'vscode', 'windows', 'cloudflare',
  'github', 'rust', '1password', 'indigo', 'anthropic', 'claude', 'gemini', 'huggingface', 'nvidia',
  'okta', 'meta', 'mistral', 'deepseek', 'vercel', 'pypi', 'nextjs', 'mysql', 'apple', 'android',
  'ansible', 'citrix', 'google', 'sonicwall', 'redhat',
] as const

/** Simple line icons, for layers of a system and for anything without a logo. */
export const GLYPHS = [
  'person', 'computer', 'laptop', 'pipeline', 'server', 'database', 'lock', 'unlock', 'package', 'globe',
  'plane', 'shield', 'scan', 'key', 'cpu', 'code', 'cloud', 'ai', 'folder', 'alert', 'puzzle', 'activity',
] as const

export type LogoId = (typeof LOGOS)[number]
export type GlyphId = (typeof GLYPHS)[number]
export type IconId = LogoId | GlyphId
export const ICON_IDS = [...LOGOS, ...GLYPHS] as [IconId, ...IconId[]]
