import { existsSync } from 'node:fs'
import { join, normalize, relative } from 'node:path'

export const resolveImage = (href, postDir, { postsDir, assetsDir }) => {
  if (/^[a-z][a-z0-9+.-]*:/i.test(href)) {
    throw new Error(`external image URLs are not allowed: ${href}`)
  }
  const decoded = decodeURIComponent(href)
  const filePath = decoded.startsWith('/')
    ? join(postsDir, decoded)
    : normalize(join(postDir, decoded))
  if (!filePath.startsWith(assetsDir + '/')) {
    throw new Error(`image must live in posts/assets/: ${href}`)
  }
  if (!existsSync(filePath)) {
    throw new Error(`image not found: ${href}`)
  }
  return `/${relative(postsDir, filePath).split('\\\\').join('/')}`
}
