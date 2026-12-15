const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

if (!document.startViewTransition && !reducedMotion.matches) {
  document.body.classList.add('page-enter')
}

const nowPlaying = document.querySelector('[data-now-playing]')
if (nowPlaying) {
  const track = nowPlaying.querySelector('.np-track')
  const scroll = nowPlaying.querySelector('[data-np-scroll]')
  const updateMarquee = () => {
    const distance = scroll.scrollWidth / 2
    if (reducedMotion.matches || distance <= track.clientWidth) {
      nowPlaying.classList.remove('marquee')
      return
    }
    scroll.style.setProperty('--np-marquee-distance', `${distance}px`)
    scroll.style.setProperty('--np-marquee-duration', `${Math.max(2, distance / 40)}s`)
    nowPlaying.classList.add('marquee')
  }
  updateMarquee()
  const marqueeObserver = new ResizeObserver(updateMarquee)
  marqueeObserver.observe(track)
  marqueeObserver.observe(scroll)
  reducedMotion.addEventListener('change', updateMarquee)
}

const waveBar = (i, n) => {
  const t = (i + 0.5) / n
  const height = 4 + Math.round(Math.abs(Math.sin(t * 90 * 0.61) * Math.sin(t * 90 * 0.17)) * 42)
  const glow = Math.pow(Math.max(0, Math.cos((t - 0.5) * Math.PI * 1.3)), 1.2)
  const hash = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1
  const color = `color-mix(in srgb, var(--accent) ${Math.round(glow * 100)}%, var(--wave-idle))`
  return `<span class="wave-bar" style="height:${height}px;background:${color};animation-duration:${(2.5 + hash * 2.5).toFixed(2)}s;animation-delay:${(-hash * 5).toFixed(2)}s"></span>`
}

const buildWaveform = () => {
  const waveform = document.querySelector('.waveform:not(.wave-article)')
  if (!waveform) return
  const n = Math.max(24, Math.min(240, Math.floor(waveform.clientWidth / 7)))
  waveform.innerHTML = Array.from({ length: n }, (_, i) => waveBar(i, n)).join('')
}

buildWaveform()

let waveTimer
window.addEventListener('resize', () => {
  clearTimeout(waveTimer)
  waveTimer = setTimeout(buildWaveform, 150)
})

const storageKey = 'blog-sidebar-collapsed'

const readStoredCollapsed = () => {
  try {
    return localStorage.getItem(storageKey)
  } catch {
    return null
  }
}

const writeStoredCollapsed = (collapsed) => {
  try {
    localStorage.setItem(storageKey, collapsed ? '1' : '0')
  } catch {
    // storage unavailable: the choice just won't persist
  }
}

const sidebar = document.querySelector('[data-sidebar]')

if (sidebar) {
  const panel = sidebar.querySelector('.sidebar-panel')
  const collapseButton = sidebar.querySelector('[data-collapse]')
  const expandButton = sidebar.querySelector('[data-expand]')
  const search = sidebar.querySelector('[data-search]')
  const noMatches = sidebar.querySelector('[data-no-matches]')
  const folders = [...sidebar.querySelectorAll('[data-folder]')]
  const mobileQuery = window.matchMedia('(max-width: 720px)')

  const setCollapsed = (collapsed, persist) => {
    sidebar.classList.toggle('collapsed', collapsed)
    collapseButton.setAttribute('aria-expanded', String(!collapsed))
    if (collapsed) {
      panel.setAttribute('inert', '')
    } else {
      panel.removeAttribute('inert')
    }
    if (persist) {
      writeStoredCollapsed(collapsed)
    }
  }

  const stored = readStoredCollapsed()
  setCollapsed(stored === null ? mobileQuery.matches : stored === '1', false)

  collapseButton.addEventListener('click', () => setCollapsed(true, true))
  expandButton.addEventListener('click', () => setCollapsed(false, true))

  const setFolderOpen = (folder, open) => {
    const toggle = folder.querySelector('[data-folder-toggle]')
    const icon = folder.querySelector('.folder-icon')
    const list = folder.querySelector('ul')
    toggle.setAttribute('aria-expanded', String(open))
    icon.textContent = open ? '−' : '+'
    list.hidden = !open
  }

  for (const folder of folders) {
    folder.querySelector('[data-folder-toggle]').addEventListener('click', () => {
      const toggle = folder.querySelector('[data-folder-toggle]')
      setFolderOpen(folder, toggle.getAttribute('aria-expanded') !== 'true')
    })
  }

  search.addEventListener('input', () => {
    const query = search.value.trim().toLowerCase()
    let visibleCount = 0
    for (const folder of folders) {
      let folderMatches = 0
      for (const link of folder.querySelectorAll('a[data-title]')) {
        const haystack = `${link.dataset.title} ${link.dataset.standfirst || ''}`
        const matches = !query || haystack.includes(query)
        link.parentElement.hidden = !matches
        if (matches) folderMatches += 1
      }
      folder.hidden = query !== '' && folderMatches === 0
      if (query && folderMatches > 0) {
        setFolderOpen(folder, true)
      }
      visibleCount += folderMatches
    }
    noMatches.hidden = visibleCount !== 0
  })

  sidebar.addEventListener('click', (event) => {
    const link = event.target.closest('a[href^="/blog/"]')
    if (link && mobileQuery.matches) {
      setCollapsed(true, true)
    }
  })
}

const timelines = document.querySelectorAll('[data-timeline]')

for (const timeline of timelines) {
  const scope = timeline.closest('.body') || timeline
  const events = [...scope.querySelectorAll('[data-tl-event]')]
  if (!events.length) continue
  const bar = timeline.querySelector('[data-tl-bar]')
  const barScope = bar || timeline
  const markers = [...timeline.querySelectorAll('[data-tl-goto]')]
  const yearEls = [...barScope.querySelectorAll('.tl-year')]
  const countEls = [...barScope.querySelectorAll('.tl-count')]
  const titleEls = [...barScope.querySelectorAll('.tl-current-title')]
  const prevButtons = [...barScope.querySelectorAll('[data-tl-bar-prev]')]
  const nextButtons = [...barScope.querySelectorAll('[data-tl-bar-next]')]
  const order = markers.map((marker) => Number(marker.dataset.tlGoto))
  let active = -1
  let suppressUntil = 0

  const setActive = (index, scroll = false) => {
    active = Math.max(0, Math.min(events.length - 1, index))
    const rank = order.indexOf(active)
    events.forEach((event, i) => event.classList.toggle('is-active', i === active))
    markers.forEach((marker) => {
      const isActive = Number(marker.dataset.tlGoto) === active
      marker.classList.toggle('is-active', isActive)
      if (isActive) {
        marker.setAttribute('aria-current', 'true')
      } else {
        marker.removeAttribute('aria-current')
      }
    })
    const current = events[active]
    const format = String(countEls[0]?.dataset.tlCountFormat || '')
    yearEls.forEach((el) => { el.textContent = current.dataset.tlYear })
    titleEls.forEach((el) => { el.textContent = current.dataset.tlTitle })
    countEls.forEach((el) => {
      el.textContent = format.replace('{n}', String(rank + 1)).replace('{m}', String(events.length))
    })
    prevButtons.forEach((button) => { button.disabled = rank === 0 })
    nextButtons.forEach((button) => { button.disabled = rank === order.length - 1 })
    if (scroll) {
      suppressUntil = Date.now() + 800
      current.scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth', block: 'start' })
    }
  }

  const updateFromViewport = () => {
    if (bar) {
      const stripPast = timeline.getBoundingClientRect().top <= 0
      const eventsRemain = events[events.length - 1].getBoundingClientRect().bottom > 0
      bar.classList.toggle('is-visible', stripPast && eventsRemain)
    }
    if (Date.now() < suppressUntil) return
    const line = window.innerHeight * 0.4
    let index = 0
    events.forEach((event, i) => {
      if (event.getBoundingClientRect().top <= line) index = i
    })
    const doc = document.documentElement
    if (window.innerHeight + window.scrollY >= doc.scrollHeight - 80) {
      index = events.length - 1
    } else if (window.scrollY <= 80) {
      index = order[0]
    }
    setActive(index)
  }
  window.addEventListener('scroll', updateFromViewport, { passive: true })

  prevButtons.forEach((button) => button.addEventListener('click', () => setActive(order[(order.indexOf(active) + order.length - 1) % order.length], true)))
  nextButtons.forEach((button) => button.addEventListener('click', () => setActive(order[(order.indexOf(active) + 1) % order.length], true)))
  markers.forEach((marker) => marker.addEventListener('click', () => setActive(Number(marker.dataset.tlGoto), true)))

  setActive(order[0])
  updateFromViewport()
}

const humanize = (iso) => {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000)
  if (days <= 0) return 'today'
  if (days === 1) return 'yesterday'
  if (days < 7) return `${days} days ago`
  if (days < 30) {
    const weeks = Math.round(days / 7)
    return weeks === 1 ? '1 week ago' : `${weeks} weeks ago`
  }
  if (days < 365) {
    const months = Math.round(days / 30)
    return months === 1 ? '1 month ago' : `${months} months ago`
  }
  const years = Math.round(days / 365)
  return years === 1 ? '1 year ago' : `${years} years ago`
}

const repoUpdatedEls = [...document.querySelectorAll('.repo-updated[datetime]')]

if (repoUpdatedEls.length) {
  const renderRepoUpdated = () => {
    for (const el of repoUpdatedEls) {
      el.textContent = humanize(el.getAttribute('datetime'))
    }
  }
  renderRepoUpdated()
  setInterval(renderRepoUpdated, 60000)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) renderRepoUpdated()
  })
}
