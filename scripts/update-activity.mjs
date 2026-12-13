import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse, stringify } from 'yaml'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

const [repoOwner] = (process.env.GITHUB_REPOSITORY || '').split('/')
const username = process.env.GITHUB_USERNAME || repoOwner
const githubToken = process.env.GITHUB_TOKEN

const ghHeaders = {
  Authorization: `Bearer ${githubToken}`,
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
  'User-Agent': 'blog-about-activity-updater',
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

const updateNowPlaying = async () => {
  const { SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET, SPOTIFY_REFRESH_TOKEN } = process.env
  if (!SPOTIFY_CLIENT_ID || !SPOTIFY_CLIENT_SECRET || !SPOTIFY_REFRESH_TOKEN) {
    console.log('spotify: credentials not set, skipping')
    return false
  }
  const tokenRes = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${SPOTIFY_CLIENT_ID}:${SPOTIFY_CLIENT_SECRET}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: SPOTIFY_REFRESH_TOKEN }),
  })
  if (!tokenRes.ok) throw new Error(`spotify token refresh failed: ${tokenRes.status}`)
  const { access_token: accessToken } = await tokenRes.json()
  const res = await fetch('https://api.spotify.com/v1/me/top/tracks?time_range=short_term&limit=1', {
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (!res.ok) throw new Error(`spotify top tracks failed: ${res.status}`)
  const track = (await res.json()).items?.[0]
  if (!track) throw new Error('spotify: no top track in response')
  const profilePath = join(root, 'content', 'profile.yaml')
  const profile = parse(readFileSync(profilePath, 'utf8'))
  const nowPlaying = {
    title: track.name,
    artist: track.artists.map((artist) => artist.name).join(', '),
    year: Number(String(track.album.release_date).slice(0, 4)),
  }
  if (track.external_urls?.spotify) {
    nowPlaying.url = track.external_urls.spotify
  }
  if (JSON.stringify(profile.nowPlaying) === JSON.stringify(nowPlaying)) {
    console.log('spotify: now-playing unchanged')
    return false
  }
  profile.nowPlaying = nowPlaying
  writeFileSync(profilePath, stringify(profile))
  console.log(`spotify: now-playing -> ${nowPlaying.title} — ${nowPlaying.artist} (${nowPlaying.year})`)
  return true
}

const ghGet = async (url) => {
  const res = await fetch(url, { headers: ghHeaders })
  if (res.status === 422) return null
  if (!res.ok) throw new Error(`github ${url}: ${res.status}`)
  return res.json()
}

const updateRepos = async () => {
  if (!username || !githubToken) {
    console.log('github: env not set, skipping')
    return false
  }
  const since = new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10)
  const selfRepo = process.env.GITHUB_REPOSITORY || ''
  const query = encodeURIComponent(`author:${username} committer-date:>=${since}${selfRepo ? ` -repo:${selfRepo}` : ''}`)
  const counts = new Map()
  for (let page = 1; page <= 10; page += 1) {
    const data = await ghGet(`https://api.github.com/search/commits?q=${query}&per_page=100&page=${page}`)
    if (!data?.items?.length) break
    for (const item of data.items) {
      if (item.repository.private) continue
      const name = item.repository.full_name
      counts.set(name, (counts.get(name) || 0) + 1)
    }
    if (data.items.length < 100 || page * 100 >= data.total_count) break
  }
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3)
  if (!top.length) throw new Error('github: no push events in window')
  const repos = []
  for (const [fullName, commits] of top) {
    const [repoOwner, name] = fullName.split('/')
    const res = await fetch('https://api.github.com/graphql', {
      method: 'POST',
      headers: { Authorization: `Bearer ${githubToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: `query($owner: String!, $name: String!) {
          repository(owner: $owner, name: $name) {
            description
            pushedAt
            primaryLanguage { name color }
          }
        }`,
        variables: { owner: repoOwner, name },
      }),
    })
    if (!res.ok) throw new Error(`github graphql failed: ${res.status}`)
    const { data } = await res.json()
    const repo = data.repository
    repos.push({
      name,
      url: `https://github.com/${fullName}`,
      description: repo.description || '',
      language: repo.primaryLanguage?.name || '',
      languageColor: repo.primaryLanguage?.color || '#9BA197',
      commits,
      updated: humanize(repo.pushedAt),
    })
  }
  const next = { allReposUrl: `https://github.com/${username}`, repos }
  const reposPath = join(root, 'content', 'repos.yaml')
  if (existsSync(reposPath)) {
    const current = parse(readFileSync(reposPath, 'utf8'))
    if (JSON.stringify(current) === JSON.stringify(next)) {
      console.log('github: repos unchanged')
      return false
    }
  }
  writeFileSync(reposPath, stringify(next))
  console.log(`github: wrote ${repos.length} repos`)
  return true
}

const main = async () => {
  let changed = false
  try {
    changed = (await updateNowPlaying()) || changed
  } catch (error) {
    console.error(`spotify failed, keeping previous content: ${error.message}`)
  }
  try {
    changed = (await updateRepos()) || changed
  } catch (error) {
    console.error(`github failed, keeping previous content: ${error.message}`)
  }
  if (!changed) console.log('no content changes')
}

await main()
