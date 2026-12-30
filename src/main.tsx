import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { count, countReader } from './count.ts'
import { App } from './App.tsx'
import '@fontsource/ibm-plex-mono/latin-400.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import '@fontsource/ibm-plex-mono/latin-600.css'
import '@fontsource/ibm-plex-sans/latin-400.css'
import '@fontsource/ibm-plex-sans/latin-600.css'
import './styles.css'

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)

countReader()
document.addEventListener('visibilitychange', () => { if (!document.hidden) countReader() }) // an app left open overnight
addEventListener('appinstalled', () => count('installed', undefined, true))
if (import.meta.env.PROD && 'serviceWorker' in navigator && !window.__NEWS__) {
  navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => { /* the app works without it */ })
}
