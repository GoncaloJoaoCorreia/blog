import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, normalize, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse } from 'yaml'
import matter from 'gray-matter'
import { marked } from 'marked'
import { markedHighlight } from 'marked-highlight'
import hljs from 'highlight.js/lib/common'
import { aboutPage, blogEmptyPage, blogIndexRedirect, blogPage, esc, layout, rssFeed } from './templates.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist')
const postsDir = join(root, 'posts')
const assetsDir = join(postsDir, 'assets')
const includeDrafts = process.argv.includes('--drafts')

const readContent = (name) => parse(readFileSync(join(root, 'content', `${name}.yaml`), 'utf8'))

const content = {
  profile: readContent('profile'),
  contact: readContent('contact'),
  tracks: readContent('tracks'),
  ui: readContent('ui'),
}

const normalizeDate = (value, filePath) => {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) {
    throw new Error(`${filePath}: invalid date "${value}"`)
  }
  return date.toISOString().slice(0, 10)
}

const loadPosts = () => {
  if (!existsSync(postsDir)) return []
  const posts = []
  for (const entry of readdirSync(postsDir, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name === 'assets') continue
    for (const file of readdirSync(join(postsDir, entry.name))) {
      if (!file.endsWith('.md')) continue
      const filePath = join(postsDir, entry.name, file)
      const { data, content: body } = matter(readFileSync(filePath, 'utf8'))
      if (!data.title || typeof data.title !== 'string') {
        throw new Error(`${filePath}: frontmatter "title" is required`)
      }
      if (!data.date) {
        throw new Error(`${filePath}: frontmatter "date" is required`)
      }
      posts.push({
        slug: file.slice(0, -3),
        folder: entry.name,
        title: data.title,
        date: normalizeDate(data.date, filePath),
        standfirst: data.standfirst ? String(data.standfirst) : '',
        soundtrack: data.soundtrack ? String(data.soundtrack) : null,
        draft: data.draft === true,
        body,
        filePath,
      })
    }
  }
  posts.sort((a, b) => b.date.localeCompare(a.date) || b.slug.localeCompare(a.slug))
  return posts
}

const resolveImage = (href, postDir) => {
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
  return `/${relative(postsDir, filePath).split('\\').join('/')}`
}

let activePost = null

marked.use(markedHighlight({
  highlight(code, lang) {
    if (lang && hljs.getLanguage(lang)) {
      return hljs.highlight(code, { language: lang }).value
    }
    return hljs.highlightAuto(code).value
  },
}))

marked.use({
  renderer: {
    image({ href, title, text }) {
      if (!text) {
        throw new Error(`${activePost.filePath}: image is missing alt text: ${href}`)
      }
      const src = resolveImage(href, dirname(activePost.filePath))
      return `<img src="${esc(src)}" alt="${esc(text)}"${title ? ` title="${esc(title)}"` : ''} loading="lazy">`
    },
  },
})

const renderMarkdown = (post) => {
  activePost = post
  return marked.parse(post.body)
}

const allPosts = loadPosts()
const posts = includeDrafts ? allPosts : allPosts.filter((post) => !post.draft)

for (const post of posts) {
  post.html = renderMarkdown(post)
}
posts.forEach((post, index) => {
  post.newer = posts[index - 1] || null
  post.older = posts[index + 1] || null
})

const writePage = (path, html) => {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, html)
}

rmSync(dist, { recursive: true, force: true })
mkdirSync(dist, { recursive: true })

writePage(join(dist, 'index.html'), layout({
  title: `${content.profile.name} — about`,
  description: content.profile.bio,
  page: 'about',
  showFooter: true,
  content,
  body: aboutPage({ ...content, posts }),
}))

if (posts.length > 0) {
  writePage(join(dist, 'blog', 'index.html'), blogIndexRedirect(posts[0]))
  for (const post of posts) {
    writePage(join(dist, 'blog', post.slug, 'index.html'), layout({
      title: `${post.title} — ${content.profile.name}`,
      description: post.standfirst || content.profile.bio,
      page: 'blog',
      showFooter: false,
      content,
      body: blogPage({ ui: content.ui, posts, post }),
    }))
  }
} else {
  writePage(join(dist, 'blog', 'index.html'), layout({
    title: `${content.profile.name} — blog`,
    description: content.profile.bio,
    page: 'blog',
    showFooter: false,
    content,
    body: blogEmptyPage({ ui: content.ui, posts }),
  }))
}

writePage(join(dist, 'rss.xml'), rssFeed({ profile: content.profile, posts }))

cpSync(join(root, 'src', 'styles.css'), join(dist, 'styles.css'))
cpSync(join(root, 'src', 'app.js'), join(dist, 'app.js'))

mkdirSync(join(dist, 'assets'), { recursive: true })
if (existsSync(join(root, 'assets', 'fonts'))) {
  cpSync(join(root, 'assets', 'fonts'), join(dist, 'assets', 'fonts'), { recursive: true })
}
if (existsSync(assetsDir)) {
  cpSync(assetsDir, join(dist, 'assets'), {
    recursive: true,
    filter: (src) => src.split(/[\\/]/).every((part) => !part.startsWith('.')),
  })
}

console.log(`built ${posts.length} post(s) into ${dist}${includeDrafts ? ' (drafts included)' : ''}`)
