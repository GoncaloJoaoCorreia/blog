export const esc = (value) => String(value)
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')

const xmlEsc = (value) => esc(value).replaceAll("'", '&apos;')

const header = ({ ui, page, blogHref }) => {
  const links = page === 'about'
    ? `<a href="/" aria-current="page">${esc(ui.navAbout)}</a><a href="${esc(blogHref)}">${esc(ui.navBlog)}</a>`
    : `<a href="/">${esc(ui.navAbout)}</a><a href="${esc(blogHref)}" aria-current="page">${esc(ui.navBlog)}</a>`
  return `<header>
<nav aria-label="main">
${links}
</nav>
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

export const layout = ({ title, description, page, showFooter, container, content, blogHref, mathCss, body }) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="stylesheet" href="/styles.css">
${mathCss ? '<link rel="stylesheet" href="/assets/katex/katex.min.css">' : ''}
<link rel="preload" href="/assets/fonts/space-grotesk-var.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/fonts/ibm-plex-sans-var.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/fonts/ibm-plex-mono-400.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/fonts/ibm-plex-mono-500.woff2" as="font" type="font/woff2" crossorigin>
</head>
<body data-page="${esc(page)}">
<a class="skip-link" href="#main">${esc(content.ui.skipLink)}</a>
${container ? `<div class="container">${header({ ...content, page, blogHref })}${body}</div>${showFooter ? footer(content) : ''}` : `${header({ ...content, page, blogHref })}${body}${showFooter ? footer(content) : ''}`}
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
  const title = nowPlaying.url
    ? `<a class="np-link" href="${esc(nowPlaying.url)}" target="_blank" rel="noopener">${esc(nowPlaying.title)}</a>`
    : esc(nowPlaying.title)
  return `<div class="now-playing" data-now-playing>
<span class="eq" aria-hidden="true">${eqBars.map((bar) => `<span class="eq-bar" style="height:${bar.height}px;animation-duration:${bar.duration};animation-delay:${bar.delay}"></span>`).join('')}</span>
<span class="np-text"><span class="np-label">${esc(ui.nowPlayingLabel)}</span><span class="np-track"><span class="np-track-scroll" data-np-scroll>${title} — ${esc(nowPlaying.artist)} (${nowPlaying.year})</span></span></span>
</div>`
}

const gyronny = (() => {
  const cx = 15
  const cy = 10
  const pts = [[0, 0], [15, 0], [30, 0], [30, 10], [30, 20], [15, 20], [0, 20], [0, 10]]
  let out = '<rect width="30" height="20" fill="#046A38"/>'
  for (let k = 0; k < 8; k += 1) {
    out += `<polygon points="${cx},${cy} ${pts[k]} ${pts[(k + 1) % 8]}" fill="${k % 2 ? '#046A38' : '#fff'}"/>`
  }
  return out
})()

const star = '<path id="flag-star" d="M0,-2 L0.59,-0.62 L2,-0.62 L0.9,0.24 L1.18,1.62 L0,0.8 L-1.18,1.62 L-0.9,0.24 L-2,-0.62 L-0.59,-0.62 Z" transform="translate(15,4.5)"/>'
const starRing = Array.from({ length: 11 }, (_, k) => `<use href="#flag-star" transform="rotate(${(k + 1) * 30} 15 10)"/>`).join('')

const flagDefs = {
  eu: `<g id="flag-eu"><rect width="30" height="20" rx="2" fill="#003399"/><g fill="#FFCC00">${star}${starRing}</g></g>`,
  pt: `<g id="flag-pt"><rect width="30" height="20" fill="#FF0000"/><rect width="12" height="20" fill="#006600"/><circle cx="12" cy="10" r="4" fill="#FFFF00" stroke="#000" stroke-width="0.6"/></g>`,
  porto: `<g id="flag-porto">${gyronny}</g>`,
}

const flagDefsSvg = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${Object.values(flagDefs).join('')}</defs></svg>`

const locationCell = (location) => {
  if (!Array.isArray(location)) return esc(location)
  const label = location.map((entry) => esc(entry.name)).join(' › ')
  const items = location.map((entry) => flagDefs[entry.flag]
    ? `<svg class="flag" viewBox="0 0 30 20"><use href="#flag-${esc(entry.flag)}"/></svg>`
    : esc(entry.name))
  return `<span class="loc" role="img" aria-label="${label}">${items.join('<span class="sep" aria-hidden="true">›</span>')}</span>`
}

const identityCard = ({ ui, profile }) => `<aside class="identity-card">
${flagDefsSvg}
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
${list.map((repo) => `<li><a class="repo-card" href="${esc(repo.url)}"><span class="repo-head">${githubIcon}<span class="repo-name">${esc(repo.name)}</span><span class="repo-arrow" aria-hidden="true">↗</span></span><span class="repo-desc">${esc(repo.description)}</span><span class="repo-foot"><span class="repo-meta"><span class="lang-dot" style="background:${esc(repo.languageColor)}"></span><span>${esc(repo.language)}</span><span class="repo-commits">${repo.commits} ${esc(ui.commitsUnit)}</span></span><span class="repo-updated">${esc(ui.updatedPrefix)} ${esc(repo.updated)}</span></span></a></li>`).join('\n')}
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
  return `
<main id="main">
<p class="prompt">${esc(ui.whoami)}</p>
<section class="intro">
<div class="intro-text">
<h1>${esc(profile.name)}<span class="accent-underscore">_</span></h1>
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

export const blogPage = ({ ui, posts, post }) => `
<div class="blog-body">
${sidebar({ ui, posts, currentSlug: post.slug })}
<main id="main">
<article>
<p class="path">${esc(ui.blogPathPrefix)}${esc(post.folder)} · ${post.date}</p>
<h1>${esc(post.title)}</h1>
<p class="standfirst">${esc(post.standfirst)}</p>
${post.soundtrack ? soundtrackRow({ ui, soundtrack: post.soundtrack }) : ''}
<div class="body">${post.html}</div>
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

export const redirectPage = (target, title) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<link rel="canonical" href="${esc(target)}">
<title>${esc(title)}</title>
<style>html{background:#0C0D0C;color-scheme:dark}@view-transition{navigation:auto}</style>
<script>location.replace(${JSON.stringify(target)})</script>
<noscript><meta http-equiv="refresh" content="0; url=${esc(target)}"></noscript>
</head>
<body>
<p><a href="${esc(target)}">${esc(title)}</a></p>
</body>
</html>
`

export const blogIndexRedirect = (post) => redirectPage(`/blog/${post.slug}/`, post.title)

export const rssFeed = ({ profile, posts }) => `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
<channel>
<title>${xmlEsc(profile.name)}</title>
<link>${xmlEsc(profile.siteUrl)}</link>
<description>${xmlEsc(profile.bio)}</description>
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
