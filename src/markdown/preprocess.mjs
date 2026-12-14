import { existsSync } from 'node:fs'
import { join } from 'node:path'

const splitFencedCode = (body) => {
  const segments = []
  let lines = []
  let inCode = false
  let fenceChar = ''
  let fenceLength = 0
  const flush = (code) => {
    if (lines.length > 0) segments.push({ code, text: lines.join('\n') })
    lines = []
  }
  for (const line of body.split('\n')) {
    const fence = line.match(/^ {0,3}(`{3,}|~{3,})/)
    if (!inCode) {
      if (fence) {
        flush(false)
        inCode = true
        fenceChar = fence[1][0]
        fenceLength = fence[1].length
      }
      lines.push(line)
    } else {
      lines.push(line)
      if (fence && fence[1][0] === fenceChar && fence[1].length >= fenceLength && line.slice(fence[0].length).trim() === '') {
        flush(true)
        inCode = false
      }
    }
  }
  flush(inCode)
  return segments
}

const mapOutsideCode = (body, fn) => splitFencedCode(body)
  .map((segment) => (segment.code ? segment.text : fn(segment.text)))
  .join('\n')

export const extractFootnotes = (body) => {
  const definitions = new Map()
  const cleaned = mapOutsideCode(body, (text) => text.replace(/^\[\^([^\]]+)\]:[ \t]*(.+)$/gm, (_, id, note) => {
    definitions.set(id, note)
    return ''
  }))
  return { cleaned, definitions }
}

export const embedsToImages = (body, ctx) => mapOutsideCode(body, (text) => text.replace(/!\[\[([^\]|]+)(?:\|([^\]]*))?\]\]/g, (_, file, alt) => {
  const name = file.trim()
  if (!existsSync(join(ctx.assetsDir, name))) {
    throw new Error(`${ctx.filePath}: embed not found in posts/assets/: ${name}`)
  }
  const altText = !alt || /^\d+$/.test(alt.trim()) ? name : alt.trim()
  const url = name.split('/').map(encodeURIComponent).join('/')
  return `![${altText}](/assets/${url})`
}))
