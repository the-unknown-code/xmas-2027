/** The pointer's cut-paper cursors (src/assets/cursors/*.svg), by name. In the build each is a file named by its hash
 *  (or written into the page itself, being small), so no file name tells what it is for. */
const URLS: Record<string, string> = Object.fromEntries(
  Object.entries(import.meta.glob('../assets/cursors/*.svg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>)
    .map(([p, u]) => [p.startsWith('#') ? atob(p.slice(1)) : p.split('/').pop()!.replace(/\.svg$/, ''), u]))
export const cursorUrl = (name: string) => URLS[name] ?? ''
