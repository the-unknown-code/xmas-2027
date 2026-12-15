/** What has been found, kept in this browser for the next visit: a set that writes itself to localStorage whenever
 *  something new is added. On the ?debug page nothing is read or written, so testing never touches a visitor's
 *  progress. */
export const DEBUG = !import.meta.env.PROD && new URLSearchParams(location.search).has('debug')

/** a yes/no kept the same way (not on the debug page) */
export const savedFlag = {
  get(name: string) { if (DEBUG) return false; try { return localStorage.getItem('snowreel-' + name) === '1' } catch { return false } },
  set(name: string) { if (DEBUG) return; try { localStorage.setItem('snowreel-' + name, '1') } catch { /* */ } },
  clear(name: string) { try { localStorage.removeItem('snowreel-' + name) } catch { /* */ } },
}

// (dev only, once: an earlier build let the ?debug 'reveal everything' switch be applied on a plain visit, which marked
// every film and secret found in this browser — that is undone here, so the hint ribbons and the counter come back)
if (import.meta.env.DEV && !DEBUG) try {
  if (!localStorage.getItem('snowreel-unreveal-v1')) {
    const n = (JSON.parse(localStorage.getItem('snowreel-found-secrets') ?? '[]') as string[]).length
    if (n >= 35) for (const k of ['secrets', 'films', 'titles']) localStorage.removeItem('snowreel-found-' + k)
    localStorage.setItem('snowreel-unreveal-v1', '1')
  }
} catch { /* */ }

export class SavedSet extends Set<string> {
  private key = ''
  constructor(name: string) {
    super()
    this.key = 'snowreel-found-' + name
    if (DEBUG) return
    try { for (const v of JSON.parse(localStorage.getItem(this.key) ?? '[]') as string[]) super.add(v) } catch { /* nothing kept, or no storage */ }
  }
  add(v: string) {
    const had = this.has(v)
    super.add(v)
    if (!had && this.key && !DEBUG) try { localStorage.setItem(this.key, JSON.stringify([...this])) } catch { /* private mode: kept for this visit only */ }
    return this
  }
  clear() {
    super.clear()
    if (this.key && !DEBUG) try { localStorage.removeItem(this.key) } catch { /* */ }
  }
}
