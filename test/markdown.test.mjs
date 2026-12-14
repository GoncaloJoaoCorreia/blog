import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import matter from 'gray-matter'
import { test } from 'node:test'
import { loadContent } from '../src/content.mjs'
import { renderPost } from '../src/markdown/index.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const postsDir = join(root, 'posts')
const assetsDir = join(postsDir, 'assets')
const ui = loadContent(root).ui

const loadDemoPost = (relPath) => {
  const filePath = join(root, relPath)
  const { data, content: body } = matter(readFileSync(filePath, 'utf8'))
  return {
    slug: basename(filePath, '.md'),
    folder: basename(dirname(filePath)),
    title: data.title,
    date: new Date(data.date).toISOString().slice(0, 10),
    standfirst: data.standfirst ? String(data.standfirst) : '',
    soundtrack: data.soundtrack ? String(data.soundtrack) : null,
    draft: data.draft === true,
    readingTime: data.readingTime ?? null,
    body,
    filePath,
  }
}

const renderDemo = (relPath) => renderPost(loadDemoPost(relPath), { postsDir, assetsDir, ui })

const synthPost = (body) => ({
  slug: 'synthetic',
  folder: 'demo',
  title: 'Synthetic post',
  date: '2026-12-14',
  standfirst: '',
  soundtrack: null,
  draft: true,
  readingTime: null,
  body,
  filePath: join(postsDir, 'demo', 'markdown-render-test.md'),
})

const renderSynth = (body) => renderPost(synthPost(body), { postsDir, assetsDir, ui })

const md = renderDemo('posts/demo/markdown-render-test.md')
const tl = renderDemo('posts/demo/timeline-demo.md')

test('markdown-render-test renders callouts and inline highlight', () => {
  assert.ok(md.html.includes('<aside class="callout callout-note">'))
  assert.ok(md.html.includes('callout-warning'))
  assert.ok(md.html.includes('<mark>Highlighted text</mark>'))
})

test('markdown-render-test renders footnotes with refs and back links', () => {
  assert.ok(md.html.includes('class="footnote-ref"'))
  assert.ok(md.html.includes('id="fn-demo"'))
  assert.ok(md.html.includes('footnote-back'))
})

test('markdown-render-test renders math via KaTeX and reports usedMath', () => {
  assert.ok(md.html.includes('class="katex"'))
  assert.strictEqual(md.usedMath, true)
})

test('markdown-render-test renders images with alt text and Obsidian embeds', () => {
  assert.ok(md.html.includes('src="/assets/demo.png"'))
  assert.ok(md.html.includes('alt="a generated gradient image used as a demo"'))
  assert.ok(md.html.includes('alt="the demo embed"'))
})

test('markdown-render-test syntax-highlights code blocks with hljs', () => {
  assert.ok(md.html.includes('hljs-'))
})

test('timeline-demo renders the timeline block with 7 markers', () => {
  assert.ok(tl.html.includes('data-timeline'))
  assert.strictEqual(tl.html.split('data-tl-goto=').length - 1, 7)
  assert.ok(tl.html.includes('id="tl-event-0"'))
  assert.ok(/class="tl-marker is-active"[^>]*data-tl-goto="0"/.test(tl.html))
})

test('timeline-demo computes the year span and event datetimes', () => {
  assert.ok(tl.html.includes('--tl-years:38'))
  assert.ok(tl.html.includes('datetime="1976-11-01"'))
  assert.strictEqual(tl.usedMath, false)
})

test('timeline-demo expanded head is an overview, not the current event', () => {
  assert.ok(tl.html.includes('<div class="timeline-head">\n<span class="tl-label">timeline · 1976–2013</span>\n<span class="tl-total">7 events</span>\n</div>'))
  assert.strictEqual(tl.html.split('class="tl-btn"').length - 1, 2)
  assert.ok(tl.html.includes('data-tl-bar-prev'))
  assert.ok(tl.html.includes('data-tl-bar-next'))
})

test('renderPost does not treat currency-like dollar pairs as inline math', () => {
  const { html, usedMath } = renderSynth('This costs $100 and $200 total.')
  assert.ok(!html.includes('katex'))
  assert.strictEqual(usedMath, false)
  assert.ok(html.includes('$100 and $200'))
})

test('renderPost renders inline math with special characters', () => {
  const { html, usedMath } = renderSynth('Euler: $e^{i\\pi}+1=0$ here.')
  assert.ok(html.includes('katex'))
  assert.strictEqual(usedMath, true)
})

test('renderPost renders a simple inline math expression', () => {
  const { html, usedMath } = renderSynth('The value $x$ is small.')
  assert.ok(html.includes('katex'))
  assert.strictEqual(usedMath, true)
})

test('renderPost still renders block math with double dollars', () => {
  const { html, usedMath } = renderSynth('$$\nE = mc^2\n$$')
  assert.ok(html.includes('katex'))
  assert.strictEqual(usedMath, true)
})

test('renderPost renders plain markdown (bold, inline code)', () => {
  const { html } = renderSynth('Hello **world** and `code` here.')
  assert.ok(html.includes('<strong>world</strong>'))
  assert.ok(html.includes('<code>code</code>'))
})

test('renderPost throws on an image without alt text', () => {
  assert.throws(() => renderSynth('![](../assets/demo.png)'), /missing alt text/)
})

test('renderPost throws on an image outside posts/assets', () => {
  assert.throws(() => renderSynth('![alt](../outside.png)'), /must live in posts\/assets/)
})

test('renderPost throws on an external image URL', () => {
  assert.throws(() => renderSynth('![alt](https://example.com/x.png)'), /external image URLs are not allowed/)
})

test('renderPost throws on a :::timeline block with no timeline headings', () => {
  assert.throws(() => renderSynth(':::timeline\nrange: [1976, 2013]\n:::\n'), /no headings are marked/)
})
