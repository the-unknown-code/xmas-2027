/** production only: a black screen asking for the password before anything loads. Only its SHA-256 is in the code;
 *  once given, it is remembered in this browser. (A light lock for a private preview, not real security.) */
const HASH = 'a228ebd3d834ec98a8bbcb70fa7c03fd7058fabc253b9ed22ae5e53016017c84'
const KEY = 'snowreel-pass'

async function sha256(s: string) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')
}

export function passwordGate(): Promise<void> {
  try { if (localStorage.getItem(KEY) === HASH) return Promise.resolve() } catch { /* storage unavailable: ask */ }
  return new Promise((done) => {
    const root = document.createElement('form')
    root.setAttribute('autocomplete', 'off')
    Object.assign(root.style, { position: 'fixed', inset: '0', zIndex: '9999', background: '#050507', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '18px', color: '#f2f2ee', font: '500 13px "Helvetica Neue", Arial, sans-serif', letterSpacing: '.08em' })
    const title = document.createElement('p')
    title.textContent = 'SNOWREEL'
    const input = document.createElement('input')
    input.type = 'password'; input.placeholder = 'Password'; input.autofocus = true
    Object.assign(input.style, { background: 'transparent', border: '0', borderBottom: '1px solid rgb(242 242 238 / .35)', color: '#f2f2ee', font: 'inherit', letterSpacing: '.2em', textAlign: 'center', padding: '8px 4px', width: '220px', outline: 'none' })
    const msg = document.createElement('p')
    Object.assign(msg.style, { minHeight: '1em', opacity: '.55', fontSize: '11px' })
    root.append(title, input, msg)
    document.body.appendChild(root)
    setTimeout(() => input.focus(), 50)
    root.addEventListener('submit', async (e) => {
      e.preventDefault()
      if ((await sha256(input.value.trim())) === HASH) {
        try { localStorage.setItem(KEY, HASH) } catch { /* not remembered */ }
        root.remove()
        done()
      } else { msg.textContent = 'Wrong password'; input.value = ''; input.focus() }
    })
  })
}
