import { existsSync } from 'node:fs'
import { join } from 'node:path'

export const extractFootnotes = (body) => {
  const definitions = new Map()
  const cleaned = body.replace(/^\[\^([^\]]+)\]:[ \t]*(.+)$/gm, (_, id, text) => {
    definitions.set(id, text)
    return ''
  })
  return { cleaned, definitions }
}

export const embedsToImages = (body, ctx) => body.replace(/!\[\[([^\]|]+)(?:\|([^\]]*))?\]\]/g, (_, file, alt) => {
  const name = file.trim()
  if (!existsSync(join(ctx.assetsDir, name))) {
    throw new Error(`${ctx.filePath}: embed not found in posts/assets/: ${name}`)
  }
  const altText = !alt || /^\d+$/.test(alt.trim()) ? name : alt.trim()
  return `![${altText}](/assets/${name})`
})
