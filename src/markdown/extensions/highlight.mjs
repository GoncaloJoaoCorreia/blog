export const highlight = () => ({
  name: 'highlight',
  level: 'inline',
  start(src) {
    const match = src.match(/==/)
    return match ? match.index : undefined
  },
  tokenizer(src) {
    const match = src.match(/^==([^=\n]+)==/)
    if (!match) return undefined
    return { type: 'highlight', raw: match[0], tokens: this.lexer.inlineTokens(match[1]) }
  },
  renderer(token) {
    return `<mark>${this.parser.parseInline(token.tokens)}</mark>`
  },
})
