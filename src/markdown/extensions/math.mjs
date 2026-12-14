import katex from 'katex'

export const mathBlock = (ctx) => ({
  name: 'mathBlock',
  level: 'block',
  start(src) {
    const match = src.match(/\$\$/)
    return match ? match.index : undefined
  },
  tokenizer(src) {
    const match = src.match(/^\$\$([\s\S]+?)\$\$(?:\n+|$)/)
    if (!match) return undefined
    ctx.usedMath = true
    return { type: 'mathBlock', raw: match[0], tex: match[1].trim() }
  },
  renderer(token) {
    return `${katex.renderToString(token.tex, { displayMode: true, throwOnError: false })}\n`
  },
})

export const mathInline = (ctx) => ({
  name: 'mathInline',
  level: 'inline',
  start(src) {
    const match = src.match(/\$/)
    return match ? match.index : undefined
  },
  tokenizer(src) {
    const match = src.match(/^\$([^\s$][^$\n]*?)\$(?!\d)/)
    if (!match) return undefined
    ctx.usedMath = true
    return { type: 'mathInline', raw: match[0], tex: match[1] }
  },
  renderer(token) {
    return katex.renderToString(token.tex, { displayMode: false, throwOnError: false })
  },
})
