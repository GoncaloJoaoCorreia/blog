import { dirname } from 'node:path'
import { Marked } from 'marked'
import { markedHighlight } from 'marked-highlight'
import hljs from 'highlight.js/lib/common'
import { esc } from '../html.mjs'
import { extractFootnotes, embedsToImages } from './preprocess.mjs'
import { resolveImage } from './helpers.mjs'
import { callout } from './extensions/callout.mjs'
import { highlight } from './extensions/highlight.mjs'
import { footnoteRef } from './extensions/footnote-ref.mjs'
import { mathBlock, mathInline } from './extensions/math.mjs'
import { timeline, tlHeading } from './extensions/timeline.mjs'

export const renderPost = (post, { postsDir, assetsDir, ui }) => {
  const ctx = { filePath: post.filePath, ui, postsDir, assetsDir, usedMath: false, timelineEvents: [] }
  const md = new Marked()
  md.use({ extensions: [callout(ctx), highlight(ctx), footnoteRef(ctx), mathBlock(ctx), mathInline(ctx), tlHeading(ctx), timeline(ctx)] })
  md.use(markedHighlight({
    highlight(code, lang) {
      if (lang && hljs.getLanguage(lang)) {
        return hljs.highlight(code, { language: lang }).value
      }
      return hljs.highlightAuto(code).value
    },
  }))
  md.use({
    renderer: {
      image({ href, title, text }) {
        if (!text) {
          throw new Error(`${ctx.filePath}: image is missing alt text: ${href}`)
        }
        const src = resolveImage(href, dirname(ctx.filePath), { postsDir, assetsDir })
        return `<img src="${esc(src)}" alt="${esc(text)}"${title ? ` title="${esc(title)}"` : ''} loading="lazy">`
      },
    },
  })
  const { cleaned, definitions } = extractFootnotes(post.body)
  let html = md.parse(embedsToImages(cleaned, ctx))
  if (definitions.size > 0) {
    const items = [...definitions.entries()]
      .map(([id, text]) => `<li id="fn-${esc(id)}">${md.parseInline(text)} <a class="footnote-back" href="#fnref-${esc(id)}">↩</a></li>`)
      .join('\n')
    html += `<section class="footnotes"><hr class="footnotes-sep"><ol>\n${items}\n</ol></section>\n`
  }
  return { html, usedMath: ctx.usedMath }
}
