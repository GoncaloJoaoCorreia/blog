import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { esc } from './html.mjs'

export { esc }

const flagsDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'flags')

const flagDimsCache = new Map()

const flagDims = (id) => {
  if (flagDimsCache.has(id)) return flagDimsCache.get(id)
  let dims = 'height="12"'
  try {
    const svg = readFileSync(join(flagsDir, `${id}.svg`), 'utf8').slice(0, 400)
    const w = Number(/width="([0-9.]+)"/.exec(svg)?.[1])
    const h = Number(/height="([0-9.]+)"/.exec(svg)?.[1])
    if (Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) {
      dims = `width="${Math.round((w / h) * 12 * 100) / 100}" height="12"`
    }
  } catch {
    // unreadable svg: fall back to height only
  }
  flagDimsCache.set(id, dims)
  return dims
}

const xmlEsc = (value) => esc(value).replaceAll("'", '&apos;')

const header = ({ ui, profile, page, blogHref }) => {
  const links = page === 'about'
    ? `<a href="/" aria-current="page">${esc(ui.navAbout)}</a><a href="${esc(blogHref)}">${esc(ui.navBlog)}</a>`
    : `<a href="/">${esc(ui.navAbout)}</a><a href="${esc(blogHref)}" aria-current="page">${esc(ui.navBlog)}</a>`
  return `<header>
<div class="header-inner">
<span class="brand">
<span class="brand-mark" aria-hidden="true">Ⓐ</span>
<a href="/">${esc(profile.brand)}</a>
</span>
<nav aria-label="main">
${links}
</nav>
</div>
</header>
`
}

const footer = ({ ui, contact }) => `
<footer id="contact">
<div class="footer-inner">
<div class="footer-top">
<span class="footer-say">${esc(ui.footerHeading)}${contact.email ? `<a href="mailto:${esc(contact.email)}">${esc(contact.email)}</a>` : ''}</span>
<nav aria-label="social">
${Object.entries(contact.links).map(([label, url]) => `<a href="${esc(url)}">${esc(label)}</a>`).join('\n')}
</nav>
</div>
<p class="footer-tagline">${esc(ui.footerTagline)}</p>
</div>
</footer>
`

export const layout = ({ title, description, page, showFooter, container, content, blogHref, mathCss, canonical, body }) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${canonical ? `<link rel="canonical" href="${esc(canonical)}">` : ''}
<link rel="stylesheet" href="/styles.css">
${mathCss ? '<link rel="stylesheet" href="/assets/katex/katex.min.css">' : ''}
<link rel="preload" href="/assets/fonts/space-grotesk-var.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/fonts/ibm-plex-sans-var.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/fonts/ibm-plex-mono-400.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/fonts/ibm-plex-mono-500.woff2" as="font" type="font/woff2" crossorigin>
</head>
<body data-page="${esc(page)}">
<a class="skip-link" href="#main">${esc(content.ui.skipLink)}</a>
${header({ ...content, page, blogHref })}${container ? `<div class="container">${body}</div>${showFooter ? footer(content) : ''}` : `${body}${showFooter ? footer(content) : ''}`}
<script src="/app.js" defer></script>
</body>
</html>
`

const eqBars = [
  { height: 10, duration: '0.9s', delay: '-0.2s' },
  { height: 16, duration: '1.1s', delay: '-0.7s' },
  { height: 18, duration: '0.8s', delay: '-0.4s' },
  { height: 14, duration: '1.3s', delay: '-0.9s' },
]

const nowPlayingStrip = ({ ui, nowPlaying }) => {
  const text = `${esc(nowPlaying.title)} — ${esc(nowPlaying.artist)} (${nowPlaying.year})`
  const segment = (extra) => nowPlaying.url
    ? `<a class="np-link" href="${esc(nowPlaying.url)}" target="_blank" rel="noopener"${extra}>${text}</a>`
    : text
  return `<div class="now-playing" data-now-playing>
<span class="eq" aria-hidden="true">${eqBars.map((bar) => `<span class="eq-bar" style="height:${bar.height}px;animation-duration:${bar.duration};animation-delay:${bar.delay}"></span>`).join('')}</span>
<span class="np-text"><span class="np-label">${esc(ui.nowPlayingLabel)}</span><span class="np-track"><span class="np-track-scroll" data-np-scroll><span class="np-seg">${segment('')}</span><span class="np-seg" aria-hidden="true">${segment(' tabindex="-1"')}</span></span></span></span>
</div>`
}

const ccMark = `<svg class="license-mark" viewBox="0 0 30 30" aria-hidden="true"><path d="M14.972 0c4.196 0 7.769 1.465 10.715 4.393A14.426 14.426 0 0128.9 9.228C29.633 11.04 30 12.964 30 15c0 2.054-.363 3.978-1.085 5.772a13.77 13.77 0 01-3.2 4.754 15.417 15.417 0 01-4.983 3.322A14.932 14.932 0 0114.973 30c-1.982 0-3.88-.38-5.692-1.14a15.087 15.087 0 01-4.875-3.293c-1.437-1.437-2.531-3.058-3.281-4.862A14.71 14.71 0 010 15c0-1.982.38-3.888 1.138-5.719a15.062 15.062 0 013.308-4.915C7.303 1.456 10.812 0 14.972 0zm.055 2.706c-3.429 0-6.313 1.196-8.652 3.589a12.896 12.896 0 00-2.72 4.031 11.814 11.814 0 00-.95 4.675c0 1.607.316 3.156.95 4.646a12.428 12.428 0 002.72 3.992 12.362 12.362 0 003.99 2.679c1.483.616 3.037.924 4.662.924 1.607 0 3.164-.312 4.675-.937a12.954 12.954 0 004.084-2.705c2.339-2.286 3.508-5.152 3.508-8.6 0-1.66-.304-3.231-.91-4.713a11.994 11.994 0 00-2.651-3.965c-2.412-2.41-5.314-3.616-8.706-3.616zm-.188 9.803l-2.01 1.045c-.215-.445-.477-.758-.79-.937-.312-.178-.602-.268-.87-.268-1.34 0-2.01.884-2.01 2.652 0 .803.17 1.446.509 1.928.34.482.84.724 1.5.724.876 0 1.492-.43 1.85-1.286l1.847.937a4.407 4.407 0 01-1.634 1.728c-.696.42-1.464.63-2.303.63-1.34 0-2.42-.41-3.242-1.233-.821-.82-1.232-1.964-1.232-3.428 0-1.428.416-2.562 1.246-3.401.83-.84 1.879-1.26 3.147-1.26 1.858 0 3.188.723 3.992 2.17zm8.652 0l-1.983 1.045c-.214-.445-.478-.758-.79-.937-.313-.178-.613-.268-.897-.268-1.34 0-2.01.884-2.01 2.652 0 .803.17 1.446.51 1.928.338.482.838.724 1.5.724.874 0 1.49-.43 1.847-1.286l1.875.937a4.606 4.606 0 01-1.66 1.728c-.696.42-1.455.63-2.277.63-1.357 0-2.441-.41-3.253-1.233-.814-.82-1.22-1.964-1.22-3.428 0-1.428.415-2.562 1.246-3.401.83-.84 1.879-1.26 3.147-1.26 1.857 0 3.18.723 3.965 2.17z" fill="currentColor"/></svg>`

const zeroMark = `<svg class="license-mark" viewBox="0 0 30 30" aria-hidden="true"><path fill-rule="evenodd" clip-rule="evenodd" d="M4.443 4.36C7.3 1.447 10.807 0 14.97 0c4.196 0 7.777 1.462 10.725 4.39a14.365 14.365 0 013.214 4.843C29.639 11.037 30 12.964 30 15c0 2.055-.36 3.984-1.093 5.788-.714 1.785-1.781 3.362-3.193 4.737a15.399 15.399 0 01-4.978 3.32A14.972 14.972 0 0114.969 30c-1.983 0-3.883-.374-5.705-1.125-1.804-.767-3.428-1.869-4.874-3.298-1.428-1.446-2.516-3.069-3.266-4.873A14.701 14.701 0 010 15c0-1.982.374-3.882 1.124-5.704a15.224 15.224 0 013.32-4.937zM23.73 6.312C21.319 3.903 18.424 2.7 15.03 2.7c-3.429 0-6.316 1.2-8.655 3.591a13.054 13.054 0 00-2.731 4.044A11.899 11.899 0 002.7 15c0 1.607.32 3.154.945 4.653a12.806 12.806 0 002.73 3.992 12.651 12.651 0 003.993 2.68c1.482.607 3.038.913 4.663.913 1.608 0 3.154-.31 4.654-.935a12.9 12.9 0 004.097-2.71C26.12 21.307 27.3 18.447 27.3 15c0-1.66-.306-3.234-.914-4.716a12.033 12.033 0 00-2.657-3.97zM8.802 15c0-3.961 1.246-8.634 6.198-8.634s6.197 4.673 6.197 8.634c0 3.962-1.245 8.634-6.197 8.634-4.953 0-6.198-4.672-6.198-8.634zm6.755-5.305A2.291 2.291 0 0015 9.622c-2.547 0-2.668 3.633-2.668 5.377 0 .562.014 1.313.116 2.08l3.298-6.06c.342-.592.168-1.016-.19-1.324zM17.668 15c0-.683-.025-1.654-.2-2.584l-3.686 6.366c-.514.772-.157 1.209.41 1.45.05.02.105.037.157.052l.095.031c.172.043.356.064.557.064 2.546 0 2.667-3.634 2.667-5.379z" fill="currentColor"/></svg>`

const markIcon = (glyph) => `<svg class="license-mark" viewBox="0 0 30 30" aria-hidden="true"><circle cx="15" cy="15" r="12.6" fill="none" stroke="currentColor" stroke-width="2.6"/>${glyph}</svg>`

const byMark = markIcon('<circle cx="15" cy="10.6" r="3.9" fill="currentColor"/><path d="M8 23.4c.5-4 3.4-6.6 7-6.6s6.5 2.6 7 6.6" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>')
const saMark = markIcon('<path d="M21.9 11.6A7.4 7.4 0 1 0 22.4 15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M22.9 6.8v5h-5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>')
const ncMark = markIcon('<path d="M15 7v16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/><path d="M18.3 10.2c-.6-1.2-1.8-1.9-3.3-1.9-1.9 0-3.4 1-3.4 2.6 0 3.4 7 1.9 7 5.3 0 1.7-1.6 2.7-3.6 2.7-1.7 0-3-.7-3.6-1.9" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/><path d="M8 22.5l14-15" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/>')
const ndMark = markIcon('<rect x="8" y="10.4" width="14" height="3.4" rx="1.7" fill="currentColor"/><rect x="8" y="16.2" width="14" height="3.4" rx="1.7" fill="currentColor"/>')

const licenseMarks = {
  cc0: ccMark + zeroMark,
  'cc-by': ccMark + byMark,
  'cc-by-sa': ccMark + byMark + saMark,
  'cc-by-nd': ccMark + byMark + ndMark,
  'cc-by-nc': ccMark + byMark + ncMark,
  'cc-by-nc-sa': ccMark + byMark + ncMark + saMark,
  'cc-by-nc-nd': ccMark + byMark + ncMark + ndMark,
}

const locationCell = (location) => {
  if (!Array.isArray(location)) return esc(location)
  const label = location.map((entry) => esc(entry.name)).join(' › ')
  const items = location.map((entry) => {
    const id = String(entry.flag || '')
    return /^[a-z0-9-]+$/.test(id) && existsSync(join(flagsDir, `${id}.svg`))
      ? `<img class="flag" src="/assets/flags/${id}.svg" alt="" title="${esc(entry.name)}" ${flagDims(id)}>`
      : esc(entry.name)
  })
  return `<span class="loc" role="img" aria-label="${label}">${items.join('<span class="sep" aria-hidden="true">›</span>')}</span>`
}

const identityCard = ({ ui, profile }) => `<aside class="identity-card">
<dl>
<div class="id-row"><dt>${esc(ui.locationLabel)}</dt><dd>${locationCell(profile.location)}</dd></div>
<div class="id-row"><dt>${esc(ui.languagesLabel)}</dt><dd>${esc(profile.languages)}</dd></div>
<div class="id-row"><dt>${esc(ui.playsLabel)}</dt><dd>${esc(profile.plays)}</dd></div>
</dl>
${nowPlayingStrip({ ui, nowPlaying: profile.nowPlaying })}
</aside>`

const waveBar = (i, n) => {
  const t = (i + 0.5) / n
  const height = 4 + Math.round(Math.abs(Math.sin(t * 90 * 0.61) * Math.sin(t * 90 * 0.17)) * 42)
  const glow = Math.pow(Math.max(0, Math.cos((t - 0.5) * Math.PI * 1.3)), 1.2)
  const hash = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1
  const color = `color-mix(in srgb, var(--accent) ${Math.round(glow * 100)}%, var(--wave-idle))`
  return `<span class="wave-bar" style="height:${height}px;background:${color};animation-duration:${(2.5 + hash * 2.5).toFixed(2)}s;animation-delay:${(-hash * 5).toFixed(2)}s"></span>`
}

const aboutWaveform = () => `<div class="waveform" aria-hidden="true">${Array.from({ length: 90 }, (_, i) => waveBar(i, 90)).join('')}</div>`

const articleWaveform = () => {
  const bars = []
  for (let i = 0; i < 32; i += 1) {
    const height = 4 + Math.round(Math.abs(Math.sin(i * 0.83) * Math.sin(i * 0.29)) * 22)
    bars.push(`<span class="wave-bar" style="height:${height}px"></span>`)
  }
  return `<div class="waveform wave-article" aria-hidden="true">${bars.join('')}</div>`
}

const tracksSection = ({ ui, tracks }) => {
  const list = tracks.tracks || []
  if (!list.length) return ''
  return `<section id="tracks" class="tracks">
<div class="section-head"><h2>${esc(ui.recentTransmissions)}</h2></div>
<ul>
${list.map((track) => `<li><button type="button" class="play" aria-pressed="false" aria-label="${esc(ui.playLabel)} ${esc(track.name)}">▶</button><span class="track-info"><span class="track-name">${esc(track.name)}</span><span class="track-note">${esc(track.note)}</span></span><span class="track-duration">${esc(track.duration)}</span></li>`).join('\n')}
</ul>
</section>`
}

const githubIcon = '<svg viewBox="0 0 16 16" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z"/></svg>'

const reposSection = ({ ui, repos }) => {
  const list = (repos.repos || []).slice(0, 3)
  if (!list.length) return ''
  const allLink = repos.allReposUrl ? `<a class="all-posts" href="${esc(repos.allReposUrl)}">${esc(ui.allRepos)}</a>` : ''
  return `<section id="repos" class="repos">
<div class="section-head"><h2>${esc(ui.activeRepos)}</h2>${allLink}</div>
<ul class="repo-grid">
${list.map((repo) => `<li><a class="repo-card" href="${esc(repo.url)}"><span class="repo-head">${githubIcon}<span class="repo-name">${esc(repo.name)}</span><span class="repo-arrow" aria-hidden="true">↗</span></span><span class="repo-desc">${esc(repo.description)}</span><span class="repo-foot"><span class="lang-dot" style="background:${esc(repo.languageColor)}"></span><span>${esc(repo.language)}</span><time class="repo-updated" datetime="${esc(repo.updatedAt)}">${esc(repo.updatedAt.slice(0, 10))}</time></span></a></li>`).join('\n')}
</ul>
</section>`
}

const latestWriting = ({ ui, posts }) => {
  const latest = posts.slice(0, 3)
  if (!latest.length) return ''
  return `<section class="latest">
<div class="section-head"><h2>${esc(ui.latestWriting)}</h2><a class="all-posts" href="/blog/">${esc(ui.allPosts)}</a></div>
<ul>
${latest.map((post) => `<li><a href="/blog/${post.slug}/"><span class="post-date">${post.date}</span><span class="post-title">${esc(post.title)}</span><span class="post-folder">${esc(post.folder)}/</span></a></li>`).join('\n')}
</ul>
</section>`
}

export const aboutPage = ({ profile, ui, posts, tracks, repos }) => {
  const hasTracks = (tracks.tracks || []).length > 0
  const [namePart, ...rest] = profile.name.split('@')
  const handle = rest.length ? '@' + rest.join('@') : ''
  return `
<main id="main">
<p class="prompt">${esc(ui.whoami)}</p>
<section class="intro">
<div class="intro-text">
<h1>${esc(namePart)}${handle ? `<span class="accent-underscore">${esc(handle)}</span>` : ''}</h1>
<p class="bio">${esc(profile.bio)}</p>
<p class="cta"><a class="btn btn-primary" href="/blog/">${esc(ui.readBlog)}</a>${hasTracks ? `<a class="btn" href="#tracks">${esc(ui.hearNoise)}</a>` : ''}</p>
</div>
${identityCard({ ui, profile })}
</section>
${aboutWaveform()}
${tracksSection({ ui, tracks })}
${reposSection({ ui, repos })}
${latestWriting({ ui, posts })}
</main>
`
}

export const notFoundPage = ({ ui, blogHref }) => `
<main id="main">
<p class="prompt">${esc(ui.notFoundPrompt)}</p>
<section class="intro">
<div class="intro-text">
<h1>${esc(ui.notFoundTitle)}</h1>
<p class="bio">${esc(ui.notFoundBody)}</p>
<p class="cta"><a class="btn btn-primary" href="/">${esc(ui.goHome)}</a><a class="btn" href="${esc(blogHref)}">${esc(ui.readBlog)}</a></p>
</div>
</section>
</main>
`

const sidebar = ({ ui, posts, currentSlug }) => {
  const folders = [...new Set(posts.map((post) => post.folder))]
  return `<aside class="sidebar" data-sidebar>
<div class="sidebar-panel">
<div class="sidebar-head">
<span class="index-label">${esc(ui.indexLabel)} ${posts.length} ${esc(ui.postsUnit)}</span>
<button type="button" class="collapse-btn" data-collapse aria-expanded="true" aria-label="${esc(ui.collapseLabel)}">${esc(ui.collapse)}</button>
</div>
<input type="search" class="search" data-search placeholder="${esc(ui.searchPlaceholder)}" aria-label="${esc(ui.searchLabel)}">
<div class="folders" data-folders>
${folders.map((folder) => `<section class="folder" data-folder="${esc(folder)}">
<h3><button type="button" class="folder-toggle" data-folder-toggle aria-expanded="true"><span>${esc(folder)}/</span><span class="folder-icon" aria-hidden="true">−</span></button></h3>
<ul>
${posts.filter((post) => post.folder === folder).map((post) => `<li><a href="/blog/${post.slug}/" data-title="${esc(post.title.toLowerCase())}" data-standfirst="${esc(post.standfirst.toLowerCase())}"${post.slug === currentSlug ? ' class="current" aria-current="page"' : ''}><span class="post-title">${esc(post.title)}</span><span class="post-date">${post.date}</span>${post.draft ? ` <span class="draft-mark">${esc(ui.draftMark)}</span>` : ''}</a></li>`).join('\n')}
</ul>
</section>`).join('\n')}
</div>
<p class="no-matches" data-no-matches hidden>${esc(ui.noMatches)}</p>
</div>
<div class="rail">
<button type="button" class="expand-btn" data-expand aria-label="${esc(ui.expandLabel)}">${esc(ui.expand)}</button>
<span class="rail-label">${esc(ui.indexLabel)} ${posts.length} ${esc(ui.postsUnit)}</span>
</div>
</aside>`
}

const soundtrackRow = ({ ui, soundtrack }) => `<div class="soundtrack">
<button type="button" class="play" aria-pressed="false" aria-label="${esc(ui.playLabel)} ${esc(soundtrack)}">▶</button>
<span class="written-to">${esc(ui.writtenTo)} ${esc(soundtrack)}</span>
${articleWaveform()}
</div>`

const licenseLine = ({ licenses, post }) => {
  const declared = post.license
  if (!declared) return ''
  const preset = declared.id ? licenses[declared.id] : undefined
  const name = declared.name ?? preset?.name
  const url = declared.url ?? preset?.url
  if (!name || !url) {
    throw new Error(`${post.filePath}: license needs a known "id" or both "name" and "url"`)
  }
  const mark = declared.id ? (licenseMarks[declared.id] ?? '') : ''
  const note = declared.note ?? preset?.note
  const noteHtml = note ? ` · ${esc(note)}` : ''
  return `<p class="license">${mark}<a href="${esc(url)}" target="_blank" rel="noopener">${esc(name)}</a>${noteHtml}</p>`
}

export const blogPage = ({ ui, licenses, posts, post }) => `
<div class="blog-body">
${sidebar({ ui, posts, currentSlug: post.slug })}
<main id="main">
<article>
<p class="path">${esc(ui.blogPathPrefix)}${esc(post.folder)} · ${post.date}${post.readingTime ? ` · ${post.readingTime} ${esc(ui.minRead)}` : ''}</p>
<h1>${esc(post.title)}</h1>
<p class="standfirst">${esc(post.standfirst)}</p>
${post.soundtrack ? soundtrackRow({ ui, soundtrack: post.soundtrack }) : ''}
<div class="body">${post.html}</div>
${licenseLine({ licenses, post })}
<nav class="pager" aria-label="more posts">
${post.newer ? `<a href="/blog/${post.newer.slug}/">${esc(ui.newer)}</a>` : '<span class="pager-slot" aria-hidden="true"></span>'}
${post.older ? `<a href="/blog/${post.older.slug}/">${esc(ui.older)}</a>` : '<span class="pager-slot" aria-hidden="true"></span>'}
</nav>
</article>
</main>
</div>
`

export const blogEmptyPage = ({ ui, posts }) => `
<div class="blog-body">
${sidebar({ ui, posts, currentSlug: null })}
<main id="main">
<p class="no-posts">${esc(ui.noPostsYet)}</p>
</main>
</div>
`

export const rssFeed = ({ profile, posts }) => `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>${xmlEsc(profile.name)}</title>
<link>${xmlEsc(profile.siteUrl)}</link>
<description>${xmlEsc(profile.bio)}</description>
<language>en</language>
<atom:link href="${xmlEsc(profile.siteUrl)}/rss.xml" rel="self" type="application/rss+xml" />
<lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${posts.map((post) => `<item>
<title>${xmlEsc(post.title)}</title>
<link>${xmlEsc(profile.siteUrl)}/blog/${esc(post.slug)}/</link>
<guid>${xmlEsc(profile.siteUrl)}/blog/${esc(post.slug)}/</guid>
<pubDate>${new Date(`${post.date}T00:00:00Z`).toUTCString()}</pubDate>
<description>${xmlEsc(post.standfirst)}</description>
</item>`).join('\n')}
</channel>
</rss>
`
