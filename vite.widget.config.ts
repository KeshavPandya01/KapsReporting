import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

/** The desktop widget's screen. It is built on its own and is not part of the website. */
export default defineConfig({ root: 'widget', base: './', publicDir: false, plugins: [react()], build: { outDir: 'dist', emptyOutDir: true } })
