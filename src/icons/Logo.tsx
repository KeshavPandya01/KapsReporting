import {
  siAndroid, siAngular, siBun, siCloudflare, siDocker, siFirefoxbrowser, siGit, siGitlab, siGo, siGooglechrome, siGooglecloud, siJavascript, siKotlin,
  siKubernetes, siMongodb, siNodedotjs, siNpm, siPhp, siPostgresql, siPython, siReact, siRedis, siRuby, siSvelte, siTypescript, siVuedotjs,
} from 'simple-icons'
import type { IconId } from './ids.ts'
import { Icon } from './Icon.tsx'

const WINDOWS = 'M1.500 1.500h10v10h-10zM12.500 1.500h10v10h-10zM1.500 12.500h10v10h-10zM12.500 12.500h10v10h-10z'
/** One-colour versions of logos that Icon.tsx shows in full colour. */
const plain: Partial<Record<IconId, string>> = {
  python: siPython.path, npm: siNpm.path, nodejs: siNodedotjs.path, react: siReact.path, typescript: siTypescript.path, javascript: siJavascript.path, go: siGo.path,
  docker: siDocker.path, kubernetes: siKubernetes.path, gitlab: siGitlab.path, postgresql: siPostgresql.path, mongodb: siMongodb.path, redis: siRedis.path, kotlin: siKotlin.path,
  php: siPhp.path, ruby: siRuby.path, googlecloud: siGooglecloud.path, chrome: siGooglechrome.path, firefox: siFirefoxbrowser.path, vuejs: siVuedotjs.path, angular: siAngular.path,
  svelte: siSvelte.path, git: siGit.path, bun: siBun.path, cloudflare: siCloudflare.path, android: siAndroid.path, windows: WINDOWS,
}

/** A logo in white, for covers. The few without a one-colour version are turned white by the stylesheet. */
export function Logo({ id }: { id: IconId }) {
  const path = plain[id]
  return path ? <svg className="icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={path} /></svg> : <Icon id={id} size={24} />
}
