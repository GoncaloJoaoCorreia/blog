import { parse } from 'yaml'
import { esc } from '../../html.mjs'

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

export const tlHeading = (ctx) => ({
  name: 'tlHeading',
  level: 'block',
  start(src) {
    const match = src.match(/^#{1,6}[ \t]/m)
    return match ? match.index : undefined
  },
  tokenizer(src) {
    const match = src.match(/^(#{1,6})[ \t]+(.+?)[ \t]+\[timeline:([^\]]+)\][ \t]*(?:\n|$)/)
    if (!match) return undefined
    const filePath = ctx.filePath
    const date = parseTimelineDate(match[3], filePath)
    const title = match[2].trim()
    const plainTitle = title.replaceAll(/[*_`]/g, '')
    const tlIndex = ctx.timelineEvents.length
    ctx.timelineEvents.push({ tlIndex, date, title: plainTitle })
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
    const first = ctx.timelineEvents.reduce((a, b) => (b.date.frac < a.date.frac ? b : a))
    const isActive = token.tlIndex === first.tlIndex
    return `<time class="tl-date" datetime="${date.iso}"><span class="tl-event-year">${date.year}</span>${month}</time>\n<h${token.depth} id="tl-event-${token.tlIndex}" class="tl-event-head${isActive ? ' is-active' : ''}" data-tl-event data-tl-year="${date.year}" data-tl-title="${esc(token.plainTitle)}">${this.parser.parseInline(token.tokens)}</h${token.depth}>\n`
  },
})

export const timeline = (ctx) => ({
  name: 'timeline',
  level: 'block',
  start(src) {
    const match = src.match(/^:::timeline[ \t]*$/m)
    return match ? match.index : undefined
  },
  tokenizer(src) {
    const match = src.match(/^:::timeline[ \t]*\n(?:([\s\S]*?)\n)?:::[ \t]*(?:\n|$)/)
    if (!match) return undefined
    const filePath = ctx.filePath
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
    const filePath = ctx.filePath
    if (ctx.timelineEvents.length === 0) {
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
    const sorted = ctx.timelineEvents.map((event) => ({ ...event, frac: event.date.frac })).sort((a, b) => a.frac - b.frac)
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
    const ui = ctx.ui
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
})
