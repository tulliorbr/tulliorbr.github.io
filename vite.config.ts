import { defineConfig } from 'vite'
import { injectCsp } from './src/lib/csp.ts'

export default defineConfig({
  // GitHub Pages serves project sites under /<repo>/; the workflow passes it in.
  base: process.env.BASE_PATH ?? '/',
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 900 },
  plugins: [{ name: 'csp', apply: 'build', transformIndexHtml: (html) => injectCsp(html) }],
})
