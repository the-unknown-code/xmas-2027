import { defineConfig, type PluginOption } from 'vite'
import { appendFileSync, existsSync, mkdirSync, readFileSync, watchFile, writeFileSync } from 'node:fs'
import { scrambleStrings } from './scramble-strings.ts'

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
  // __TEASER (temporary, dev only): frames of the teaser video posted by the page, saved as _teaser/frames/fNNNN.jpg
  plugins.push({ name: 'teaser-frames', apply: 'serve', configureServer(server) {
    server.middlewares.use('/__teaser/frame', (req, res) => {
      const n = new URL(req.url ?? '', 'http://x').searchParams.get('n') ?? '0', chunks: Buffer[] = []
      req.on('data', (c: Buffer) => chunks.push(c))
      req.on('end', () => { mkdirSync('_teaser/frames', { recursive: true }); writeFileSync(`_teaser/frames/f${n.padStart(4, '0')}.jpg`, Buffer.concat(chunks)); res.end('ok') })
    })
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
  // the secrets' pictures are looked up by their file names: in the build only their ids are kept (E01 …), not where they live
  plugins.push({ name: 'hide-egg-shot-names', apply: 'build', renderChunk: (code: string) => code.replace(/(["'`])\.\.\/assets\/egg-shots\/(\w+)\.(?:jpg|jpeg|png|webp)\1/g, (_m: string, q: string, n: string) => `${q}${n}${q}`) })
  // …and the cursors' names too (encoded, as the hints' are)
  plugins.push({ name: 'hide-cursor-names', apply: 'build', renderChunk: (code: string) => code.replace(/(["'`])\.\.\/assets\/cursors\/([\w-]+)\.svg\1/g, (_m: string, q: string, n: string) => `${q}#${Buffer.from(n).toString('base64')}${q}`) })
  // the tuning panel ships (hidden) to apply the exported values, so in the build its labels — and the names in the
  // exported defaults — are written as codes ('~' + a hash), the same code in both: nothing in the files spells out
  // what is hidden. The panel's restore (debug.ts, panelKey) compares by code, so every value still lands. Build only.
  const panelHash = (s: string) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0 } return h.toString(36) }
  const code = (s: string) => (s.startsWith('~') ? s : `~${panelHash(s)}`)
  plugins.push({ name: 'scramble-panel', apply: 'build', enforce: 'pre', transform(src: string, id: string) {
    if (/[\\/]src[\\/]ui[\\/]default-settings\.ts$/.test(id)) {
      const at = src.indexOf('= {'), data = JSON.parse(src.slice(at + 2).trim())
      const walk = (part: any): any => ({
        controllers: Object.fromEntries(Object.entries(part?.controllers ?? {}).map(([k, v]) => [code(k), v])),
        folders: Object.fromEntries(Object.entries(part?.folders ?? {}).map(([k, f]) => [code(k), walk(f)])),
      })
      return { code: `export const DEFAULT_SETTINGS: any = ${JSON.stringify({ ...data, panel: walk(data.panel) })}\n`, map: null }
    }
    if (/[\\/]src[\\/]ui[\\/]egg-icons\.ts$/.test(id)) {
      // the secrets' names serve only the panel's labels ('E01 · …: points', 'E01 · … (| = new line)'): in the build the
      // name goes, and each secret carries those two labels' codes instead (lp, lh — read in debug.ts below)
      return { code: src.replace(/\{ id: '(E\d\d)',([^\n]*?)name: '((?:\\.|[^'\\])*)'/g, (_m: string, eid: string, mid: string, body: string) => {
        const name = new Function(`return '${body}'`)() as string
        return `{ id: '${eid}',${mid}name: '', lp: '${code(`${eid} · ${name}: points`)}', lh: '${code(`${eid} · ${name} (| = new line)`)}'`
      }), map: null }
    }
    if (/[\\/]src[\\/]ui[\\/]debug\.ts$/.test(id)) {
      // only plain literal labels: .name('…') and addFolder('…') (labels made up at run time are coded by panelKey)
      src = src.replace('.name(`${e.id} · ${e.name}: points`)', '.name((e as any).lp ?? `${e.id} · ${e.name}: points`)')
        .replace('.name(`${e.id} · ${e.name} (| = new line)`)', '.name((e as any).lh ?? `${e.id} · ${e.name} (| = new line)`)')
      return { code: src.replace(/(\.name\(|addFolder\()(['"])((?:\\.|(?!\2)[^\\\n])*)\2\)/g, (m: string, call: string, q: string, body: string) => {
        if (body.includes('${')) return m
        const label = new Function(`return ${q}${body}${q}`)() as string
        return `${call}'${code(label)}')`
      }), map: null }
    }
  } })
  // every plain string in our code (riddles, Santa's lines, captions, names): scrambled in the built files (scramble-strings.ts)
  plugins.push(scrambleStrings())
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
