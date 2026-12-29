import {
  Activity, BrainCircuit, Cloud, Code, Cpu, Database, Folder, Globe, KeyRound, Laptop, Lock, LockOpen, Monitor,
  Package, Plane, Puzzle, ScanLine, Server, Shield, TriangleAlert, User, Workflow, type LucideIcon,
} from 'lucide-react'
import {
  si1password, siAndroid, siAnsible, siCitrix, siGoogle, siRedhat, siSonicwall, siAnthropic, siApple, siClaude, siDeepseek, siGithub, siGooglegemini, siHuggingface,
  siIndigo, siLinux, siMeta, siMistralai, siMysql, siNextdotjs, siNvidia, siOkta, siPypi, siRust, siVercel,
} from 'simple-icons'
import angular from 'devicon/icons/angular/angular-original.svg'
import azure from 'devicon/icons/azure/azure-original.svg'
import bun from 'devicon/icons/bun/bun-original.svg'
import chrome from 'devicon/icons/chrome/chrome-original.svg'
import cloudflare from 'devicon/icons/cloudflare/cloudflare-original.svg'
import docker from 'devicon/icons/docker/docker-original.svg'
import firefox from 'devicon/icons/firefox/firefox-original.svg'
import git from 'devicon/icons/git/git-original.svg'
import gitlab from 'devicon/icons/gitlab/gitlab-original.svg'
import go from 'devicon/icons/go/go-original.svg'
import googlecloud from 'devicon/icons/googlecloud/googlecloud-original.svg'
import java from 'devicon/icons/java/java-original.svg'
import javascript from 'devicon/icons/javascript/javascript-original.svg'
import kotlin from 'devicon/icons/kotlin/kotlin-original.svg'
import kubernetes from 'devicon/icons/kubernetes/kubernetes-original.svg'
import mongodb from 'devicon/icons/mongodb/mongodb-original.svg'
import nodejs from 'devicon/icons/nodejs/nodejs-original.svg'
import npm from 'devicon/icons/npm/npm-original.svg'
import php from 'devicon/icons/php/php-original.svg'
import postgresql from 'devicon/icons/postgresql/postgresql-original.svg'
import python from 'devicon/icons/python/python-original.svg'
import react from 'devicon/icons/react/react-original.svg'
import redis from 'devicon/icons/redis/redis-original.svg'
import ruby from 'devicon/icons/ruby/ruby-original.svg'
import svelte from 'devicon/icons/svelte/svelte-original.svg'
import typescript from 'devicon/icons/typescript/typescript-original.svg'
import vscode from 'devicon/icons/vscode/vscode-original.svg'
import vuejs from 'devicon/icons/vuejs/vuejs-original.svg'
import windows from 'devicon/icons/windows11/windows11-original.svg'
import type { GlyphId, IconId, LogoId } from './ids.ts'

/** A string is full-colour artwork; an object is a one-colour logo drawn in the text colour. */
const logos: Record<LogoId, string | { path: string }> = {
  python, npm, azure, nodejs, react, typescript, javascript, go, docker, kubernetes, gitlab, postgresql, mongodb,
  redis, java, kotlin, php, ruby, googlecloud, linux: siLinux, chrome, firefox, vuejs, angular, svelte, git, bun, vscode,
  windows, cloudflare, github: siGithub, rust: siRust, '1password': si1password, indigo: siIndigo,
  anthropic: siAnthropic, claude: siClaude, gemini: siGooglegemini, huggingface: siHuggingface, nvidia: siNvidia,
  okta: siOkta, meta: siMeta, mistral: siMistralai, deepseek: siDeepseek, vercel: siVercel, pypi: siPypi,
  nextjs: siNextdotjs, mysql: siMysql, apple: siApple, android: siAndroid,
  ansible: siAnsible, citrix: siCitrix, google: siGoogle, sonicwall: siSonicwall, redhat: siRedhat,
}
const glyphs: Record<GlyphId, LucideIcon> = {
  person: User, computer: Monitor, laptop: Laptop, pipeline: Workflow, server: Server, database: Database,
  lock: Lock, unlock: LockOpen, package: Package, globe: Globe, plane: Plane, shield: Shield, scan: ScanLine,
  key: KeyRound, cpu: Cpu, code: Code, cloud: Cloud, ai: BrainCircuit, folder: Folder, alert: TriangleAlert,
  puzzle: Puzzle, activity: Activity,
}

export function Icon({ id, size }: { id: IconId; size: number }) {
  if (id in glyphs) {
    const Glyph = glyphs[id as GlyphId]
    return <Glyph className="icon" size={size} strokeWidth={1.75} aria-hidden="true" />
  }
  const logo = logos[id as LogoId]
  return typeof logo === 'string' ? (
    <img className="icon" src={logo} width={size} height={size} alt="" />
  ) : (
    <svg className="icon" viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden="true">
      <path d={logo.path} />
    </svg>
  )
}
