import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, normalize, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse } from 'yaml'
import matter from 'gray-matter'
import { marked } from 'marked'
import { markedHighlight } from 'marked-highlight'
import hljs from 'highlight.js/lib/common'
import katex from 'katex'
import { aboutPage, blogEmptyPage, blogIndexRedirect, blogPage, esc, layout, redirectPage, rssFeed } from './templates.mjs'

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
  repos: readContent('repos'),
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
      if (data.readingTime !== undefined && (!Number.isInteger(data.readingTime) || data.readingTime <= 0)) {
        throw new Error(`${filePath}: frontmatter "readingTime" must be a positive integer`)
      }
      posts.push({
        slug: file.slice(0, -3),
        folder: entry.name,
        title: data.title,
        date: normalizeDate(data.date, filePath),
        standfirst: data.standfirst ? String(data.standfirst) : '',
        soundtrack: data.soundtrack ? String(data.soundtrack) : null,
        draft: data.draft === true,
        readingTime: data.readingTime ?? null,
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
let usedMath = false

const calloutExtension = {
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
}

const highlightExtension = {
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
}

const footnoteRefExtension = {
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
}

const mathBlockExtension = {
  name: 'mathBlock',
  level: 'block',
  start(src) {
    const match = src.match(/\$\$/)
    return match ? match.index : undefined
  },
  tokenizer(src) {
    const match = src.match(/^\$\$([\s\S]+?)\$\$(?:\n+|$)/)
    if (!match) return undefined
    usedMath = true
    return { type: 'mathBlock', raw: match[0], tex: match[1].trim() }
  },
  renderer(token) {
    return `${katex.renderToString(token.tex, { displayMode: true, throwOnError: false })}\n`
  },
}

const mathInlineExtension = {
  name: 'mathInline',
  level: 'inline',
  start(src) {
    const match = src.match(/\$/)
    return match ? match.index : undefined
  },
  tokenizer(src) {
    const match = src.match(/^\$([^\s$][^$\n]*?)\$/)
    if (!match) return undefined
    usedMath = true
    return { type: 'mathInline', raw: match[0], tex: match[1] }
  },
  renderer(token) {
    return katex.renderToString(token.tex, { displayMode: false, throwOnError: false })
  },
}

marked.use({ extensions: [calloutExtension, highlightExtension, footnoteRefExtension, mathBlockExtension, mathInlineExtension] })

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

const extractFootnotes = (body) => {
  const definitions = new Map()
  const cleaned = body.replace(/^\[\^([^\]]+)\]:[ \t]*(.+)$/gm, (_, id, text) => {
    definitions.set(id, text)
    return ''
  })
  return { cleaned, definitions }
}

const embedsToImages = (body) => body.replace(/!\[\[([^\]|]+)(?:\|([^\]]*))?\]\]/g, (_, file, alt) => {
  const name = file.trim()
  if (!existsSync(join(assetsDir, name))) {
    throw new Error(`${activePost.filePath}: embed not found in posts/assets/: ${name}`)
  }
  const altText = !alt || /^\d+$/.test(alt.trim()) ? name : alt.trim()
  return `![${altText}](/assets/${name})`
})

const renderMarkdown = (post) => {
  activePost = post
  const { cleaned, definitions } = extractFootnotes(post.body)
  let html = marked.parse(embedsToImages(cleaned))
  if (definitions.size > 0) {
    const items = [...definitions.entries()]
      .map(([id, text]) => `<li id="fn-${esc(id)}">${marked.parseInline(text)} <a class="footnote-back" href="#fnref-${esc(id)}">↩</a></li>`)
      .join('\n')
    html += `<section class="footnotes"><hr class="footnotes-sep"><ol>\n${items}\n</ol></section>\n`
  }
  return html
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

const blogHref = posts.length > 0 ? `/blog/${posts[0].slug}/` : '/blog/'
const mathCss = usedMath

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
  container: true,
  content,
  blogHref,
  mathCss,
  body: aboutPage({ ...content, posts }),
}))

writePage(join(dist, 'about', 'index.html'), redirectPage('/', `${content.profile.name} — about`))

if (posts.length > 0) {
  writePage(join(dist, 'blog', 'index.html'), blogIndexRedirect(posts[0]))
  for (const post of posts) {
    writePage(join(dist, 'blog', post.slug, 'index.html'), layout({
      title: `${post.title} — ${content.profile.name}`,
      description: post.standfirst || content.profile.bio,
      page: 'blog',
      showFooter: true,
      content,
      blogHref,
      mathCss,
      body: blogPage({ ui: content.ui, posts, post }),
    }))
  }
} else {
  writePage(join(dist, 'blog', 'index.html'), layout({
    title: `${content.profile.name} — blog`,
    description: content.profile.bio,
    page: 'blog',
    showFooter: true,
    content,
    blogHref,
    mathCss,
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
if (existsSync(join(root, 'assets', 'flags'))) {
  cpSync(join(root, 'assets', 'flags'), join(dist, 'assets', 'flags'), { recursive: true })
}
if (mathCss) {
  mkdirSync(join(dist, 'assets', 'katex'), { recursive: true })
  cpSync(join(root, 'node_modules', 'katex', 'dist', 'katex.min.css'), join(dist, 'assets', 'katex', 'katex.min.css'))
  cpSync(join(root, 'node_modules', 'katex', 'dist', 'fonts'), join(dist, 'assets', 'katex', 'fonts'), { recursive: true })
}
if (existsSync(assetsDir)) {
  cpSync(assetsDir, join(dist, 'assets'), {
    recursive: true,
    filter: (src) => src.split(/[\\/]/).every((part) => !part.startsWith('.')),
  })
}

console.log(`built ${posts.length} post(s) into ${dist}${includeDrafts ? ' (drafts included)' : ''}`)
