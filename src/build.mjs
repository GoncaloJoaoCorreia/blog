import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { aboutPage, blogEmptyPage, blogPage, layout, notFoundPage, rssFeed } from './templates.mjs'
import { loadContent } from './content.mjs'
import { loadPosts } from './posts.mjs'
import { renderPost } from './markdown/index.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist')
const postsDir = join(root, 'posts')
const assetsDir = join(postsDir, 'assets')
const includeDrafts = process.argv.includes('--drafts')

const content = loadContent(root)

const allPosts = loadPosts(postsDir, content.licenses)
const posts = includeDrafts ? allPosts : allPosts.filter((post) => !post.draft)

for (const post of posts) {
  const { html, usedMath } = renderPost(post, { postsDir, assetsDir, ui: content.ui })
  post.html = html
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
  body: blogPage({ ui: content.ui, licenses: content.licenses, posts, post }),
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
