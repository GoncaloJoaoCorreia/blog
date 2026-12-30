import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import matter from 'gray-matter'

const isoDateOnly = /^\d{4}-\d{2}-\d{2}$/

const normalizeDate = (value, filePath) => {
  let date
  if (value instanceof Date) {
    date = value
  } else if (typeof value === 'string' && isoDateOnly.test(value)) {
    date = new Date(`${value}T00:00:00Z`)
  } else {
    date = new Date(value)
  }
  if (Number.isNaN(date.getTime())) {
    throw new Error(`${filePath}: invalid date "${value}"`)
  }
  return date.toISOString().slice(0, 10)
}

const normalizeLicense = (value, licenses, filePath) => {
  if (value === undefined || value === null) return null
  const license = typeof value === 'string' ? { id: value } : value
  if (typeof license !== 'object' || Array.isArray(license)) {
    throw new Error(`${filePath}: frontmatter "license" must be a license id or a mapping`)
  }
  const { id, name, url, note } = license
  for (const [key, entry] of Object.entries({ id, name, url, note })) {
    if (entry !== undefined && typeof entry !== 'string') {
      throw new Error(`${filePath}: frontmatter "license.${key}" must be a string`)
    }
  }
  if (id !== undefined && !licenses[id]) {
    throw new Error(`${filePath}: unknown license id "${id}" (known: ${Object.keys(licenses).join(', ')})`)
  }
  if (id === undefined && !(name && url)) {
    throw new Error(`${filePath}: frontmatter "license" needs a known "id" or both "name" and "url"`)
  }
  const normalized = {}
  if (id) normalized.id = id
  if (name) normalized.name = name
  if (url) normalized.url = url
  if (note) normalized.note = note
  return normalized
}

export const loadPosts = (postsDir, licenses = {}) => {
  if (!existsSync(postsDir)) return []
  const posts = []
  const seenSlugs = new Map()
  for (const entry of readdirSync(postsDir, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name === 'assets') continue
    for (const file of readdirSync(join(postsDir, entry.name))) {
      if (!file.endsWith('.md')) continue
      const filePath = join(postsDir, entry.name, file)
      const slug = file.slice(0, -3)
      if (seenSlugs.has(slug)) {
        throw new Error(`${filePath}: duplicate post slug "${slug}" (already used by ${seenSlugs.get(slug)})`)
      }
      seenSlugs.set(slug, filePath)
      const { data, content: body } = matter(readFileSync(filePath, 'utf8'))
      if (!data.title || typeof data.title !== 'string') {
        throw new Error(`${filePath}: frontmatter "title" is required`)
      }
      if (!data.date) {
        throw new Error(`${filePath}: frontmatter "date" is required`)
      }
      if (data.readingTime !== undefined && (!Number.isInteger(data.readingTime) || data.readingTime <= 0)) {
        throw new Error(`${filePath}: frontmatter "readingTime" must be a positive integer`)
      }
      posts.push({
        slug,
        folder: entry.name,
        title: data.title,
        date: normalizeDate(data.date, filePath),
        standfirst: data.standfirst ? String(data.standfirst) : '',
        soundtrack: data.soundtrack ? String(data.soundtrack) : null,
        draft: data.draft === true,
        license: normalizeLicense(data.license, licenses, filePath),
        readingTime: data.readingTime ?? Math.max(1, Math.ceil(body.split(/\s+/).filter(Boolean).length / 200)),
        body,
        filePath,
      })
    }
  }
  posts.sort((a, b) => b.date.localeCompare(a.date) || b.slug.localeCompare(a.slug))
  return posts
}
