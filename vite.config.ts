import { defineConfig, type PluginOption } from 'vite'
import { existsSync, readFileSync } from 'node:fs'

// iPhones only give a page access to the motion sensors over HTTPS. If the self-signed certificate
// plugin is installed (npm i -D @vitejs/plugin-basic-ssl) the dev server uses it; if not, it runs
// over plain HTTP as before.
export default defineConfig(async () => {
  const plugins: PluginOption[] = []
  // `npm run dev:http` (NO_HTTPS=1) skips the certificate and serves plain HTTP
  // a locally trusted certificate (mkcert → certs/localhost.pem + certs/localhost-key.pem) wins over the self-signed one
  const trusted = !process.env.NO_HTTPS && existsSync('certs/localhost.pem') && existsSync('certs/localhost-key.pem')
  if (!process.env.NO_HTTPS && !trusted) try {
    const name = '@vitejs/plugin-basic-ssl'
    plugins.push((await import(name)).default())
  } catch {
    /* not installed: plain HTTP */
  }
  return {
    plugins,
    server: { host: true, ...(trusted ? { https: { cert: readFileSync('certs/localhost.pem'), key: readFileSync('certs/localhost-key.pem') } } : {}) },
    build: { target: 'es2022' },
  }
})
