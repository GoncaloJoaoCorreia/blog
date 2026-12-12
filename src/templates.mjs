export const esc = (value) => String(value)
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')

const xmlEsc = (value) => esc(value).replaceAll("'", '&apos;')

const markSvg = '<svg class="mark" viewBox="0 0 32 32" width="28" height="28" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="16" cy="16" r="12"/><path d="M7 29 L16 3 L25 29 M5 20 H27"/></svg>'

const header = ({ ui, profile, page }) => {
  const links = page === 'about'
    ? `<a href="/" aria-current="page">${esc(ui.navAbout)}</a><a href="/blog">${esc(ui.navBlog)}</a><a href="#contact">${esc(ui.navContact)}</a>`
    : `<a href="/">${esc(ui.navAbout)}</a><a href="/blog" aria-current="page">${esc(ui.navBlog)}</a>`
  return `<header>
<nav aria-label="main">
<a class="brand" href="/">${markSvg}<span>${esc(profile.name)}</span></a>
${links}
</nav>
</header>
`
}

const footer = ({ ui, contact }) => `
<footer id="contact">
<h2>${esc(ui.footerHeading)}</h2>
<p><a href="mailto:${esc(contact.email)}">${esc(contact.email)}</a></p>
<p class="pgp">${esc(contact.pgpFingerprint)}</p>
<nav aria-label="social">
${Object.entries(contact.links).map(([label, url]) => `<a href="${esc(url)}">${esc(label)}</a>`).join('\n')}
</nav>
<p>${esc(ui.footerTagline)}</p>
</footer>
`

export const layout = ({ title, description, page, showFooter, content, body }) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="stylesheet" href="/styles.css">
</head>
<body data-page="${esc(page)}">
<a class="skip-link" href="#main">${esc(content.ui.skipLink)}</a>
${header({ ...content, page })}
${body}
${showFooter ? footer(content) : ''}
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

const nowPlayingStrip = ({ ui, nowPlaying }) => `<div class="now-playing">
<span class="np-icon" aria-hidden="true">♪</span>
<span class="eq" aria-hidden="true">${eqBars.map((bar) => `<span class="eq-bar" style="height:${bar.height}px;animation-duration:${bar.duration};animation-delay:${bar.delay}"></span>`).join('')}</span>
<span class="np-text"><span class="np-label">${esc(ui.nowPlayingLabel)}</span><span class="np-track">${esc(nowPlaying.title)} — ${esc(nowPlaying.artist)} (${nowPlaying.year})</span></span>
</div>`

const identityCard = ({ ui, profile }) => `<aside class="identity-card">
<dl>
<div class="id-row"><dt>${esc(ui.locationLabel)}</dt><dd>${esc(profile.location)}</dd></div>
<div class="id-row"><dt>${esc(ui.playsLabel)}</dt><dd>${esc(profile.plays)}</dd></div>
</dl>
${nowPlayingStrip({ ui, nowPlaying: profile.nowPlaying })}
</aside>`

const aboutWaveform = () => {
  const bars = []
  for (let i = 0; i < 90; i += 1) {
    const height = 4 + Math.round(Math.abs(Math.sin(i * 0.61) * Math.sin(i * 0.17)) * 42)
    bars.push(`<span class="wave-bar${i >= 30 && i <= 46 ? ' wave-accent' : ''}" style="height:${height}px"></span>`)
  }
  return `<div class="waveform" aria-hidden="true">${bars.join('')}</div>`
}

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
<h2>${esc(ui.recentTransmissions)}</h2>
<ul>
${list.map((track) => `<li><button type="button" class="play" aria-pressed="false" aria-label="${esc(ui.playLabel)} ${esc(track.name)}">▶</button><span class="track-name">${esc(track.name)}</span><span class="track-note">${esc(track.note)}</span><span class="track-duration">${esc(track.duration)}</span></li>`).join('\n')}
</ul>
</section>`
}

const latestWriting = ({ ui, posts }) => {
  const latest = posts.slice(0, 3)
  if (!latest.length) return ''
  return `<section class="latest">
<h2>${esc(ui.latestWriting)}</h2>
<ul>
${latest.map((post) => `<li><a href="/blog/${post.slug}/"><span class="post-date">${post.date}</span><span class="post-title">${esc(post.title)}</span><span class="post-folder">${esc(post.folder)}/</span></a></li>`).join('\n')}
</ul>
<a class="all-posts" href="/blog">${esc(ui.allPosts)}</a>
</section>`
}

export const aboutPage = ({ profile, ui, posts, tracks }) => `
<main id="main">
<section class="intro">
<div class="intro-text">
<p class="prompt">${esc(ui.whoami)}</p>
<h1>${esc(profile.name)}<span class="accent-underscore">_</span></h1>
<p class="bio">${esc(profile.bio)}</p>
<p class="cta"><a class="btn btn-primary" href="/blog">${esc(ui.readBlog)}</a><a class="btn" href="#tracks">${esc(ui.hearNoise)}</a></p>
</div>
${identityCard({ ui, profile })}
</section>
${aboutWaveform()}
${tracksSection({ ui, tracks })}
${latestWriting({ ui, posts })}
</main>
`

const sidebar = ({ ui, posts, currentSlug }) => {
  const folders = [...new Set(posts.map((post) => post.folder))]
  return `<aside class="sidebar" data-sidebar>
<div class="sidebar-head">
<span class="index-label">${esc(ui.indexLabel)} ${posts.length} ${esc(ui.postsUnit)}</span>
<button type="button" class="collapse-btn" data-collapse aria-expanded="true" aria-label="${esc(ui.collapseLabel)}">${esc(ui.collapse)}</button>
</div>
<input type="search" class="search" data-search placeholder="${esc(ui.searchPlaceholder)}" aria-label="${esc(ui.searchLabel)}">
<div class="folders" data-folders>
${folders.map((folder) => `<section class="folder" data-folder="${esc(folder)}">
<h3><button type="button" class="folder-toggle" data-folder-toggle aria-expanded="true">${esc(folder)}/</button></h3>
<ul>
${posts.filter((post) => post.folder === folder).map((post) => `<li><a href="/blog/${post.slug}/" data-title="${esc(post.title.toLowerCase())}" data-standfirst="${esc(post.standfirst.toLowerCase())}"${post.slug === currentSlug ? ' class="current" aria-current="page"' : ''}><span class="post-title">${esc(post.title)}</span><span class="post-date">${post.date}</span>${post.draft ? ` <span class="draft-mark">${esc(ui.draftMark)}</span>` : ''}</a></li>`).join('\n')}
</ul>
</section>`).join('\n')}
</div>
<p class="no-matches" data-no-matches hidden>${esc(ui.noMatches)}</p>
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

export const blogIndexRedirect = (post) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="refresh" content="0; url=/blog/${esc(post.slug)}/">
<link rel="canonical" href="/blog/${esc(post.slug)}/">
<title>${esc(post.title)}</title>
</head>
<body>
<p><a href="/blog/${esc(post.slug)}/">${esc(post.title)}</a></p>
</body>
</html>
`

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
