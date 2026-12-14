import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, normalize, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse } from 'yaml'
import matter from 'gray-matter'
import { marked } from 'marked'
import { markedHighlight } from 'marked-highlight'
import hljs from 'highlight.js/lib/common'
import katex from 'katex'
import { aboutPage, blogEmptyPage, blogPage, esc, layout, notFoundPage, rssFeed } from './templates.mjs'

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

const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

const parseTimelineDate = (value, filePath) => {
  const match = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/.exec(String(value).trim())
  if (!match) {
    throw new Error(`${filePath}: timeline event date must be YYYY, YYYY-MM or YYYY-MM-DD, got "${value}"`)
  }
  const year = Number(match[1])
  const month = match[2] ? Number(match[2]) : 0
  const day = match[3] ? Number(match[3]) : 0
  if (month > 12 || day > 31) {
    throw new Error(`${filePath}: timeline event date is out of range: "${value}"`)
  }
  const frac = year + (month ? (month - 1) / 12 : 0) + (day ? (day - 1) / 365 : 0)
  const iso = `${year}-${String(month || 1).padStart(2, '0')}-${String(day || 1).padStart(2, '0')}`
  return { year, frac, iso, monthName: month ? monthNames[month - 1] : null }
}

const niceTickStep = (span) => {
  for (const step of [1, 2, 5, 10, 20, 25, 50, 100, 200, 500]) {
    if (span / step <= 10) return step
  }
  return 1000
}

const fillTemplate = (template, values) => String(template).replaceAll(/\{(\w+)\}/g, (_, key) => values[key] ?? '')

let timelineEvents = []

const tlHeadingExtension = {
  name: 'tlHeading',
  level: 'block',
  start(src) {
    const match = src.match(/^#{1,6}[ \t]/m)
    return match ? match.index : undefined
  },
  tokenizer(src) {
    const match = src.match(/^(#{1,6})[ \t]+(.+?)[ \t]+\[timeline:([^\]]+)\][ \t]*(?:\n|$)/)
    if (!match) return undefined
    const filePath = activePost.filePath
    const date = parseTimelineDate(match[3], filePath)
    const title = match[2].trim()
    const plainTitle = title.replaceAll(/[*_`]/g, '')
    const tlIndex = timelineEvents.length
    timelineEvents.push({ tlIndex, date, title: plainTitle })
    return {
      type: 'tlHeading',
      raw: match[0],
      depth: match[1].length,
      tlIndex,
      date,
      plainTitle,
      tokens: this.lexer.inlineTokens(title),
    }
  },
  renderer(token) {
    const date = token.date
    const month = date.monthName ? `<span class="tl-event-month">${esc(date.monthName)}</span>` : ''
    const first = timelineEvents.reduce((a, b) => (b.date.frac < a.date.frac ? b : a))
    const isActive = token.tlIndex === first.tlIndex
    return `<time class="tl-date" datetime="${date.iso}"><span class="tl-event-year">${date.year}</span>${month}</time>\n<h${token.depth} id="tl-event-${token.tlIndex}" class="tl-event-head${isActive ? ' is-active' : ''}" data-tl-event data-tl-year="${date.year}" data-tl-title="${esc(token.plainTitle)}">${this.parser.parseInline(token.tokens)}</h${token.depth}>\n`
  },
}

const timelineExtension = {
  name: 'timeline',
  level: 'block',
  start(src) {
    const match = src.match(/^:::timeline[ \t]*$/m)
    return match ? match.index : undefined
  },
  tokenizer(src) {
    const match = src.match(/^:::timeline[ \t]*\n(?:([\s\S]*?)\n)?:::[ \t]*(?:\n|$)/)
    if (!match) return undefined
    const filePath = activePost.filePath
    const inner = (match[1] || '').trim()
    let data = {}
    if (inner) {
      try {
        data = parse(inner)
      } catch (err) {
        throw new Error(`${filePath}: timeline block has invalid YAML: ${err.message}`)
      }
      if (!data || typeof data !== 'object' || Array.isArray(data)) {
        throw new Error(`${filePath}: timeline block content must be a YAML mapping (e.g. "range: [1976, 2013]")`)
      }
    }
    return { type: 'timeline', raw: match[0], data }
  },
  renderer(token) {
    const filePath = activePost.filePath
    if (timelineEvents.length === 0) {
      throw new Error(`${filePath}: :::timeline block found but no headings are marked with [timeline:YYYY-MM]`)
    }
    let min
    let max
    if (token.data.range !== undefined) {
      if (!Array.isArray(token.data.range) || token.data.range.length !== 2 || !token.data.range.every((n) => Number.isFinite(Number(n)))) {
        throw new Error(`${filePath}: timeline "range" must be [min, max] years`)
      }
      const [rangeMin, rangeMax] = token.data.range.map(Number)
      if (rangeMin >= rangeMax) {
        throw new Error(`${filePath}: timeline "range" min must be less than max`)
      }
      min = rangeMin
      max = rangeMax
    }
    const sorted = timelineEvents.map((event) => ({ ...event, frac: event.date.frac })).sort((a, b) => a.frac - b.frac)
    if (min === undefined) {
      min = Math.floor(sorted[0].frac)
      max = Math.ceil(sorted[sorted.length - 1].frac)
      if (min === max) {
        min -= 1
        max += 1
      }
    }
    const span = max + 1 - min
    for (const event of sorted) {
      if (event.frac < min || event.frac >= max + 1) {
        throw new Error(`${filePath}: timeline event "${event.title}" (${event.date.iso}) is outside range [${min}, ${max}]`)
      }
      event.pct = ((event.frac - min) / span) * 100
    }
    const ui = content.ui
    const first = sorted[0]
    const markers = sorted.map((event) => {
      const isActive = event === first
      return `<button type="button" class="tl-marker${isActive ? ' is-active' : ''}" style="left:${event.pct}%" data-tl-goto="${event.tlIndex}" aria-label="${esc(fillTemplate(ui.timelineMarker, { year: event.date.year, title: event.title }))}"${isActive ? ' aria-current="true"' : ''}><span class="tl-marker-dot" aria-hidden="true"></span><span class="tl-marker-label" aria-hidden="true">${event.date.year}</span></button>`
    }).join('\n')
    return `<section class="timeline" data-timeline aria-label="${esc(ui.timelineLabel)}">
<div class="timeline-bar" data-tl-bar>
<div class="tl-bar-inner">
<span class="tl-year">${first.date.year}</span>
<span class="tl-current-meta">
<span class="tl-count" data-tl-count-format="${esc(ui.timelineEventOf)}">${esc(fillTemplate(ui.timelineEventOf, { n: 1, m: sorted.length }))}</span>
<span class="tl-current-title">${esc(first.title)}</span>
</span>
<span class="tl-nav">
<button type="button" class="tl-btn" data-tl-bar-prev aria-label="${esc(ui.timelinePrev)}" disabled>←</button>
<button type="button" class="tl-btn" data-tl-bar-next aria-label="${esc(ui.timelineNext)}">→</button>
</span>
</div>
</div>
<div class="timeline-head">
<div class="tl-current">
<span class="tl-year" data-tl-year>${first.date.year}</span>
<span class="tl-current-meta">
<span class="tl-count" data-tl-count data-tl-count-format="${esc(ui.timelineEventOf)}">${esc(fillTemplate(ui.timelineEventOf, { n: 1, m: sorted.length }))}</span>
<span class="tl-current-title" data-tl-title>${esc(first.title)}</span>
</span>
</div>
<div class="tl-nav">
<button type="button" class="tl-btn" data-tl-prev aria-label="${esc(ui.timelinePrev)}" disabled>←</button>
<button type="button" class="tl-btn" data-tl-next aria-label="${esc(ui.timelineNext)}">→</button>
</div>
</div>
<div class="timeline-ruler">
<div class="timeline-track" style="--tl-years:${span};--tl-tick-every:${niceTickStep(span)}">
${markers}
</div>
</div>
</section>
`
  },
}

marked.use({ extensions: [calloutExtension, highlightExtension, footnoteRefExtension, mathBlockExtension, mathInlineExtension, tlHeadingExtension, timelineExtension] })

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
  timelineEvents = []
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
  usedMath = false
  post.html = renderMarkdown(post)
  post.usedMath = usedMath
}
posts.forEach((post, index) => {
  post.newer = posts[index - 1] || null
  post.older = posts[index + 1] || null
})

const blogHref = posts.length > 0 ? `/blog/${posts[0].slug}/` : '/blog/'
const anyMath = posts.some((post) => post.usedMath)

const writePage = (path, html) => {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, html)
}

rmSync(dist, { recursive: true, force: true })
mkdirSync(dist, { recursive: true })

const aboutHtml = layout({
  title: `${content.profile.name} — about`,
  description: content.profile.bio,
  page: 'about',
  showFooter: true,
  container: true,
  content,
  blogHref,
  mathCss: false,
  canonical: '/',
  body: aboutPage({ ...content, posts }),
})

writePage(join(dist, 'index.html'), aboutHtml)
writePage(join(dist, 'about', 'index.html'), aboutHtml)

writePage(join(dist, '404.html'), layout({
  title: `404 — ${content.profile.name}`,
  description: content.profile.bio,
  page: '404',
  showFooter: true,
  container: true,
  content,
  blogHref,
  mathCss: false,
  body: notFoundPage({ ui: content.ui, blogHref }),
}))

const postHtml = (post, canonical) => layout({
  title: `${post.title} — ${content.profile.name}`,
  description: post.standfirst || content.profile.bio,
  page: 'blog',
  showFooter: true,
  content,
  blogHref,
  mathCss: post.usedMath,
  canonical,
  body: blogPage({ ui: content.ui, posts, post }),
})

if (posts.length > 0) {
  for (const post of posts) {
    writePage(join(dist, 'blog', post.slug, 'index.html'), postHtml(post))
  }
  writePage(join(dist, 'blog', 'index.html'), postHtml(posts[0], `/blog/${posts[0].slug}/`))
} else {
  writePage(join(dist, 'blog', 'index.html'), layout({
    title: `${content.profile.name} — blog`,
    description: content.profile.bio,
    page: 'blog',
    showFooter: true,
    content,
    blogHref,
    mathCss: false,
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
if (existsSync(join(root, 'assets', 'favicon.svg'))) {
  cpSync(join(root, 'assets', 'favicon.svg'), join(dist, 'assets', 'favicon.svg'))
}
if (anyMath) {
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
