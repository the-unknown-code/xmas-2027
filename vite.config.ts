import { defineConfig, type PluginOption } from 'vite'
import { appendFileSync, existsSync, mkdirSync, readFileSync, watchFile } from 'node:fs'

// iPhones only give a page access to the motion sensors over HTTPS. If the self-signed certificate
// plugin is installed (npm i -D @vitejs/plugin-basic-ssl) the dev server uses it; if not, it runs
// over plain HTTP as before.
const HASHED = { entryFileNames: 'a/[hash].js', chunkFileNames: 'a/[hash].js', assetFileNames: 'a/[hash][extname]', legalComments: 'none' as const }

export default defineConfig(async () => {
  const plugins: PluginOption[] = []
  // dev only: pages opened with ?report send their errors and what the browser supports back here, one JSON line
  // per report in reports/browser-logs.jsonl (to check Safari and Firefox without their consoles)
  plugins.push({ name: 'browser-report', apply: 'serve', configureServer(server) {
    // …and reports/browser-cmd.json, when it changes, is passed to those pages as a command (a scene tour)
    watchFile('reports/browser-cmd.json', { interval: 500 }, () => { try { server.ws.send({ type: 'custom', event: 'report-cmd', data: JSON.parse(readFileSync('reports/browser-cmd.json', 'utf8')) }) } catch { /* half-written */ } })
    server.ws.on('browser-report', (data) => { mkdirSync('reports', { recursive: true }); appendFileSync('reports/browser-logs.jsonl', JSON.stringify({ at: new Date().toISOString(), ...data }) + '\n') })
  } })
  // `npm run dev:http` (NO_HTTPS=1) skips the certificate and serves plain HTTP
  // a locally trusted certificate (mkcert → certs/localhost.pem + certs/localhost-key.pem) wins over the self-signed one
  const trusted = !process.env.NO_HTTPS && existsSync('certs/localhost.pem') && existsSync('certs/localhost-key.pem')
  if (!process.env.NO_HTTPS && !trusted) try {
    const name = '@vitejs/plugin-basic-ssl'
    plugins.push((await import(name)).default())
  } catch {
    /* not installed: plain HTTP */
  }
  // the hints' recordings are looked up by their file names: in the build those names are written encoded, so the
  // code does not spell out what each one is (see HINT_VOICES in core/experience.ts)
  plugins.push({ name: 'hide-hint-names', apply: 'build', renderChunk: (code: string) => code.replace(/(["'`])\.\.\/assets\/audio\/hints\/([\w-]+)\.(?:m4a|mp3|wav)\1/g, (_m: string, q: string, n: string) => `${q}#${Buffer.from(n).toString('base64')}${q}`) })
  // the built page: no comments left in it
  plugins.push({ name: 'strip-html-comments', apply: 'build', transformIndexHtml: (html: string) => html.replace(/<!--[\s\S]*?-->/g, '') })
  return {
    plugins,
    server: { host: true, ...(trusted ? { https: { cert: readFileSync('certs/localhost.pem'), key: readFileSync('certs/localhost-key.pem') } } : {}) },
    build: {
      target: 'es2022',
      // three.js (and the physics) in their own files: they rarely change, so a visitor who comes back after a new
      // deploy downloads only the app's own code again
      // every file built is named by its hash alone — sounds, textures, scripts: nothing in a name gives away what is
      // hidden in the experience (the easter eggs are for finding)
      rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'three', test: /node_modules[\\/]three/ }, { name: 'vendor', test: /node_modules/ }] }, ...HASHED } },
      sourcemap: false,
    },
    worker: { rolldownOptions: { output: HASHED } },
  }
})
