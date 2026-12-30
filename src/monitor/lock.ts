// Locks the monitoring history with a password. The same code runs in the browser and in the refresh job.
const ROUNDS = 600_000
export type Box = { salt: string; iv: string; data: string }
const pack = (b: Uint8Array) => btoa(Array.from(b, (x) => String.fromCharCode(x)).join(''))
const unpack = (t: string) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0))

async function key(password: string, salt: Uint8Array<ArrayBuffer>) {
  const raw = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ROUNDS }, raw, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}
export async function seal(text: string, password: string): Promise<Box> {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12))
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(password, salt), new TextEncoder().encode(text))
  return { salt: pack(salt), iv: pack(iv), data: pack(new Uint8Array(data)) }
}
/** Gives undefined for a wrong password or a damaged file. */
export async function unseal(box: Box, password: string): Promise<string | undefined> {
  try { return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unpack(box.iv) }, await key(password, unpack(box.salt)), unpack(box.data))) } catch { return undefined }
}
