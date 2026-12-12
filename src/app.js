const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

if (!document.startViewTransition && !reducedMotion.matches) {
  document.body.classList.add('page-enter')
}

const nowPlaying = document.querySelector('[data-now-playing]')
if (nowPlaying) {
  const track = nowPlaying.querySelector('.np-track')
  const scroll = nowPlaying.querySelector('[data-np-scroll]')
  const startMarquee = () => {
    if (reducedMotion.matches) return
    const distance = scroll.scrollWidth - track.clientWidth
    if (distance <= 0) return
    scroll.style.setProperty('--np-marquee-distance', `${distance}px`)
    scroll.style.setProperty('--np-marquee-duration', `${Math.max(2, distance / 40)}s`)
    nowPlaying.classList.add('marquee')
  }
  const stopMarquee = () => nowPlaying.classList.remove('marquee')
  nowPlaying.addEventListener('mouseenter', startMarquee)
  nowPlaying.addEventListener('mouseleave', stopMarquee)
  nowPlaying.addEventListener('focusin', startMarquee)
  nowPlaying.addEventListener('focusout', stopMarquee)
}

const waveform = document.querySelector('.waveform:not(.wave-article)')
if (waveform) {
  const buildWave = () => {
    const n = Math.max(24, Math.min(240, Math.floor(waveform.clientWidth / 7)))
    const bars = []
    for (let i = 0; i < n; i += 1) {
      const t = (i + 0.5) / n
      const height = 4 + Math.round(Math.abs(Math.sin(t * 90 * 0.61) * Math.sin(t * 90 * 0.17)) * 42)
      const glow = Math.pow(Math.max(0, Math.cos((t - 0.5) * Math.PI * 1.3)), 1.2)
      const hash = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1
      const color = `color-mix(in srgb, var(--accent) ${Math.round(glow * 100)}%, var(--wave-idle))`
      bars.push(`<span class="wave-bar" style="height:${height}px;background:${color};animation-duration:${(2.5 + hash * 2.5).toFixed(2)}s;animation-delay:${(-hash * 5).toFixed(2)}s"></span>`)
    }
    waveform.innerHTML = bars.join('')
  }
  let waveTimer
  window.addEventListener('resize', () => {
    clearTimeout(waveTimer)
    waveTimer = setTimeout(buildWave, 150)
  })
  buildWave()
}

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
