import { parseAst } from 'rolldown/parseAst'
import type { Plugin } from 'vite'

/**
 * Build only: every plain string in our own code (src/**) is taken out of the code and kept in one scrambled list per
 * file, read back as the page runs — so nothing in the shipped files reads as text (the riddles, Santa's lines, the
 * captions, the secrets' names). The page sees exactly the same strings; only the files are unreadable at a glance.
 * Left alone: import paths, `new URL(…, import.meta.url)` asset paths, directives, tagged templates and templates with
 * `${…}` in them. A key written as a string ({ 'a b': 1 }) becomes a computed one ({ [s(3)]: 1 }).
 * The list is read lazily through a hoisted function, so a file reached early through an import cycle still has it.
 */
export function scrambleStrings(): Plugin {
  const KEY = (i: number) => (i * 131 + 89) & 255
  const pack = (list: string[]) => {
    const bytes = new TextEncoder().encode(JSON.stringify(list))
    for (let i = 0; i < bytes.length; i++) bytes[i] ^= KEY(i)
    return Buffer.from(bytes).toString('base64')
  }
  return {
    name: 'scramble-strings',
    apply: 'build',
    enforce: 'post',
    transform(code, id) {
      if (!/[\\/]src[\\/].*\.ts$/.test(id) || id.includes('node_modules')) return null
      let ast: any
      try { ast = parseAst(code) } catch { return null }
      const edits: { start: number; end: number; text: string }[] = []
      const list: string[] = [], index = new Map<string, number>()
      const ref = (s: string) => { let i = index.get(s); if (i === undefined) { i = list.length; list.push(s); index.set(s, i) } return `__ss(${i})` }
      const isMetaUrl = (n: any) => n?.type === 'MemberExpression' && n.object?.type === 'MetaProperty' && n.property?.name === 'url'
      const walk = (n: any, parent: any, key: string) => {
        if (!n || typeof n.type !== 'string') return
        if (n.type === 'ImportDeclaration' || n.type === 'ExportAllDeclaration' || n.type === 'ImportExpression') return // (paths)
        if (n.type === 'ExportNamedDeclaration' && n.source) return
        if (n.type === 'TaggedTemplateExpression') return
        if (n.type === 'ImportSpecifier' || n.type === 'ExportSpecifier') return // (names that may be written as strings)
        if (n.type === 'NewExpression' && n.callee?.type === 'Identifier' && n.callee.name === 'URL' && n.arguments?.some(isMetaUrl)) return // (assets)
        if (n.type === 'ExpressionStatement' && n.directive) return
        if (n.type === 'Literal' && typeof n.value === 'string') {
          const keyed = key === 'key' && parent && !parent.computed && (parent.type === 'Property' || parent.type === 'MethodDefinition' || parent.type === 'PropertyDefinition')
          if (keyed && parent.kind && parent.kind !== 'init' && parent.type === 'Property') return // (getters / setters: left alone)
          edits.push({ start: n.start, end: n.end, text: keyed ? `[${ref(n.value)}]` : ref(n.value) })
          return
        }
        if (n.type === 'TemplateLiteral' && n.expressions.length === 0 && typeof n.quasis[0]?.value?.cooked === 'string') {
          edits.push({ start: n.start, end: n.end, text: ref(n.quasis[0].value.cooked) })
          return
        }
        for (const k of Object.keys(n)) {
          if (k === 'type' || k === 'start' || k === 'end') continue
          const v = n[k]
          if (Array.isArray(v)) for (const c of v) walk(c, n, k)
          else if (v && typeof v === 'object') walk(v, n, k)
        }
      }
      walk(ast, null, '')
      if (!list.length) return null
      edits.sort((a, b) => b.start - a.start)
      let out = code
      for (const e of edits) out = out.slice(0, e.start) + e.text + out.slice(e.end)
      const decoder = `var __ssC;function __ss(i){if(!__ssC){var b=atob(${JSON.stringify(pack(list))}),u=new Uint8Array(b.length);for(var j=0;j<b.length;j++)u[j]=b.charCodeAt(j)^((j*131+89)&255);__ssC=JSON.parse(new TextDecoder().decode(u))}return __ssC[i]}\n`
      return { code: out + '\n' + decoder, map: null }
    },
  }
}
