import { esc } from '../../html.mjs'

export const callout = () => ({
  name: 'callout',
  level: 'block',
  start(src) {
    const match = src.match(/^> \[![^\]]+\]/m)
    return match ? match.index : undefined
  },
  tokenizer(src) {
    const match = src.match(/^> \[!([^\]]+)\][ \t]*([^\n]*)\n((?:>[^\n]*(?:\n|$))+)/)
    if (!match) return undefined
    const inner = match[3].split('\n').map((line) => line.replace(/^>[ \t]?/, '')).join('\n')
    return {
      type: 'callout',
      raw: match[0],
      calloutType: match[1].toLowerCase(),
      title: match[2],
      titleTokens: this.lexer.inlineTokens(match[2]),
      tokens: this.lexer.blockTokens(inner),
    }
  },
  renderer(token) {
    const title = token.title ? `<p class="callout-title">${this.parser.parseInline(token.titleTokens)}</p>` : ''
    return `<aside class="callout callout-${esc(token.calloutType)}">${title}${this.parser.parse(token.tokens)}</aside>\n`
  },
})
