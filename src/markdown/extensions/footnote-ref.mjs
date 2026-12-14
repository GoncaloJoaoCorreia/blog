import { esc } from '../../html.mjs'

export const footnoteRef = () => ({
  name: 'footnoteRef',
  level: 'inline',
  start(src) {
    const match = src.match(/\[\^/)
    return match ? match.index : undefined
  },
  tokenizer(src) {
    const match = src.match(/^\[\^([^\]]+)\]/)
    if (!match) return undefined
    return { type: 'footnoteRef', raw: match[0], id: match[1] }
  },
  renderer(token) {
    const id = esc(token.id)
    return `<sup class="footnote-ref"><a href="#fn-${id}" id="fnref-${id}">[${id}]</a></sup>`
  },
})
